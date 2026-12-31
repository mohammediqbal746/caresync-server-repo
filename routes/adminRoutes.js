const express = require("express");
const { ObjectId } = require("mongodb");
const { verifyToken, authorizeRoles } = require("../middleware/authMiddleware");

function createAdminRouter({ usersCollection, doctorsCollection }) {
  const router = express.Router();

  // এই রাউটারের সব রাউট শুধুমাত্র Admin-এর জন্য
  router.use(verifyToken, authorizeRoles("Admin"));

  // সব ইউজার দেখা (পাসওয়ার্ড বাদ দিয়ে)
  router.get("/users", async (req, res) => {
    try {
      const users = await usersCollection
        .find({}, { projection: { password: 0 } })
        .sort({ createdAt: -1 })
        .toArray();
      res.json({ users });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch users", error: error.message });
    }
  });

  // সব ডাক্তার দেখা (pending / approved / rejected)
  router.get("/doctors", async (req, res) => {
    try {
      const doctors = await doctorsCollection.find().sort({ createdAt: -1 }).toArray();
      res.json({ doctors });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch doctors", error: error.message });
    }
  });

  // ডাক্তার অ্যাপ্রুভ বা রিজেক্ট করা
  router.patch("/doctors/:id/status", async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body; // "approved" | "rejected" | "pending"

      if (!ObjectId.isValid(id)) {
        return res.status(400).json({ message: "Invalid doctor ID" });
      }

      if (!["approved", "rejected", "pending"].includes(status)) {
        return res.status(400).json({ message: "Invalid status value" });
      }

      const result = await doctorsCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: { status, reviewedAt: new Date(), reviewedBy: req.user.email } }
      );

      if (result.matchedCount === 0) {
        return res.status(404).json({ message: "Doctor not found" });
      }

      res.json({ message: `Doctor status updated to ${status}` });
    } catch (error) {
      res.status(500).json({ message: "Failed to update doctor status", error: error.message });
    }
  });

  return router;
}

module.exports = createAdminRouter;