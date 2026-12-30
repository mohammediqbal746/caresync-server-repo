const express = require("express");
const { verifyToken, authorizeRoles } = require("../middleware/authMiddleware");

function createAnalyticsRouter({ appointmentsCollection, slotsCollection }) {
  const router = express.Router();

  // Challenge 1: MongoDB Aggregation Pipeline for Operator / Admin Analytics
  router.get("/operator", verifyToken, authorizeRoles("Operator", "Admin"), async (req, res) => {
    try {
      const matchStage = req.user.role === "Operator" ? { doctorEmail: req.user.email } : {};

      const [statusSummary, monthlyTrends, modeBreakdown, slotStats] = await Promise.all([
        // ১. স্ট্যাটাস অনুযায়ী সংখ্যা ও মোট আয়
        appointmentsCollection
          .aggregate([
            { $match: matchStage },
            {
              $group: {
                _id: "$status",
                count: { $sum: 1 },
                totalFee: { $sum: { $ifNull: ["$fee", 0] } },
              },
            },
          ])
          .toArray(),

        // ২. মাসিক বুকিং ও রেভিনিউ ট্রেন্ড
        appointmentsCollection
          .aggregate([
            { $match: { ...matchStage, status: { $ne: "cancelled" } } },
            {
              $group: {
                _id: {
                  $dateToString: { format: "%Y-%m", date: { $toDate: "$createdAt" } },
                },
                bookings: { $sum: 1 },
                revenue: { $sum: { $ifNull: ["$fee", 0] } },
              },
            },
            { $sort: { _id: 1 } },
          ])
          .toArray(),

        // ৩. Online vs In-Person অনুপাত
        appointmentsCollection
          .aggregate([
            { $match: matchStage },
            {
              $group: {
                _id: { $ifNull: ["$consultationType", "Online"] },
                count: { $sum: 1 },
              },
            },
          ])
          .toArray(),

        // ৪. স্লট ইউটিলাইজেশন (মোট স্লট বনাম বুকড স্লট)
        slotsCollection
          .aggregate([
            {
              $match: req.user.role === "Operator" ? { doctorEmail: req.user.email } : {},
            },
            {
              $group: {
                _id: "$isBooked",
                count: { $sum: 1 },
              },
            },
          ])
          .toArray(),
      ]);

      const totalAppointments = statusSummary.reduce((sum, item) => sum + item.count, 0);
      const totalRevenue = statusSummary
        .filter((item) => item._id !== "cancelled")
        .reduce((sum, item) => sum + item.totalFee, 0);

      res.json({
        summary: {
          totalAppointments,
          totalRevenue,
          byStatus: statusSummary,
        },
        monthlyTrends,
        modeBreakdown,
        slotStats,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate analytics", error: error.message });
    }
  });

  return router;
}

module.exports = createAnalyticsRouter;