const express = require("express");
const axios = require("axios");
const { ObjectId } = require("mongodb");
const { verifyToken } = require("../middleware/authMiddleware");

function createPaymentRouter({ appointmentsCollection, paymentsCollection }) {
  const router = express.Router();

  // SSLCommerz পেমেন্ট সেশন শুরু (Sandbox / Live)
  router.post("/init", verifyToken, async (req, res) => {
    try {
      const { appointmentId } = req.body;
      if (!appointmentId || !ObjectId.isValid(appointmentId)) {
        return res.status(400).json({ message: "Valid appointmentId is required" });
      }

      const appointment = await appointmentsCollection.findOne({
        _id: new ObjectId(appointmentId),
      });

      if (!appointment) {
        return res.status(404).json({ message: "Appointment not found" });
      }

      if (appointment.patientEmail !== req.user.email) {
        return res.status(403).json({ message: "Forbidden: Not your appointment" });
      }

      if (appointment.paymentStatus === "paid") {
        return res.status(400).json({ message: "Already paid" });
      }

      const tranId = `CS_${Date.now()}_${appointment._id.toString().slice(-6)}`;
      const baseUrl = process.env.SERVER_URL || "http://localhost:5000";
      const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

      const paymentRecord = {
        tranId,
        appointmentId: appointment._id,
        patientEmail: req.user.email,
        doctorEmail: appointment.doctorEmail,
        amount: Number(appointment.fee),
        currency: "BDT",
        status: "initiated",
        createdAt: new Date(),
      };

      await paymentsCollection.insertOne(paymentRecord);

      // SSLCommerz API কনফিগার থাকলে রিয়েল সেশন তৈরি, নাহলে লোকাল ডেমো/স্যান্ডবক্স ফলব্যাক
      if (process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASS) {
        const isSandbox = process.env.SSLCOMMERZ_IS_LIVE !== "true";
        const apiUrl = isSandbox
          ? "https://sandbox.sslcommerz.com/gwprocess/v4/api.php"
          : "https://securepay.sslcommerz.com/gwprocess/v4/api.php";

        const params = new URLSearchParams({
          store_id: process.env.SSLCOMMERZ_STORE_ID,
          store_passwd: process.env.SSLCOMMERZ_STORE_PASS,
          total_amount: String(appointment.fee),
          currency: "BDT",
          tran_id: tranId,
          success_url: `${baseUrl}/api/payments/success?tranId=${tranId}`,
          fail_url: `${baseUrl}/api/payments/fail?tranId=${tranId}`,
          cancel_url: `${baseUrl}/api/payments/cancel?tranId=${tranId}`,
          ipn_url: `${baseUrl}/api/payments/ipn`,
          cus_name: req.user.email.split("@")[0],
          cus_email: req.user.email,
          cus_add1: "Dhaka",
          cus_phone: "01700000000",
          shipping_method: "NO",
          product_name: "CareSync Consultation",
          product_category: "Telehealth",
          product_profile: "general",
        });

        const { data } = await axios.post(apiUrl, params);
        if (data?.GatewayPageURL) {
          return res.json({ tranId, paymentUrl: data.GatewayPageURL });
        }
      }

      // স্যান্ডবক্স ক্রেডেনশিয়াল না থাকলে টেস্ট করার জন্য ডাইরেক্ট সাকসেস লিংক
      res.json({
        tranId,
        paymentUrl: `${baseUrl}/api/payments/success?tranId=${tranId}`,
        mode: "sandbox-fallback",
      });
    } catch (error) {
      res.status(500).json({ message: "Payment initiation failed", error: error.message });
    }
  });

  // Payment Success Callback
  router.post("/success", async (req, res) => {
    try {
      const tranId = req.query.tranId || req.body?.tran_id;
      const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

      const payment = await paymentsCollection.findOne({ tranId });
      if (!payment) {
        return res.redirect(`${clientUrl}/dashboard/appointments?payment=invalid`);
      }

      await paymentsCollection.updateOne(
        { tranId },
        { $set: { status: "paid", paidAt: new Date(), gatewayPayload: req.body || {} } }
      );

      await appointmentsCollection.updateOne(
        { _id: payment.appointmentId },
        { $set: { paymentStatus: "paid", status: "confirmed", tranId, paidAt: new Date() } }
      );

      res.redirect(`${clientUrl}/dashboard/appointments?payment=success&tranId=${tranId}`);
    } catch (error) {
      res.status(500).json({ message: "Payment verification failed", error: error.message });
    }
  });

  router.get("/success", async (req, res) => {
    const tranId = req.query.tranId;
    const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

    if (!tranId) {
      return res.redirect(`${clientUrl}/dashboard/appointments?payment=invalid`);
    }

    const payment = await paymentsCollection.findOne({ tranId });
    if (payment) {
      await paymentsCollection.updateOne(
        { tranId },
        { $set: { status: "paid", paidAt: new Date() } }
      );
      await appointmentsCollection.updateOne(
        { _id: payment.appointmentId },
        { $set: { paymentStatus: "paid", status: "confirmed", tranId, paidAt: new Date() } }
      );
    }

    res.redirect(`${clientUrl}/dashboard/appointments?payment=success&tranId=${tranId}`);
  });

  // Fail & Cancel callbacks
  router.all("/fail", async (req, res) => {
    const tranId = req.query.tranId || req.body?.tran_id;
    const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";
    if (tranId) {
      await paymentsCollection.updateOne({ tranId }, { $set: { status: "failed" } });
    }
    res.redirect(`${clientUrl}/dashboard/appointments?payment=failed`);
  });

  router.all("/cancel", async (req, res) => {
    const tranId = req.query.tranId || req.body?.tran_id;
    const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";
    if (tranId) {
      await paymentsCollection.updateOne({ tranId }, { $set: { status: "cancelled" } });
    }
    res.redirect(`${clientUrl}/dashboard/appointments?payment=cancelled`);
  });

  return router;
}

module.exports = createPaymentRouter;