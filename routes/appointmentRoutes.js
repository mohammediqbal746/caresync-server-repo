const express = require("express");
const { ObjectId } = require("mongodb");
const { verifyToken, authorizeRoles } = require("../middleware/authMiddleware");

function createAppointmentRouter({ slotsCollection, appointmentsCollection, doctorsCollection }) {
  const router = express.Router();

  // Challenge 2: Atomic Booking (Double-Booking / Collision Prevention)
  router.post("/", verifyToken, authorizeRoles("Patient"), async (req, res) => {
    try {
      const { slotId, symptoms = "", consultationType = "Online" } = req.body;

      if (!slotId || !ObjectId.isValid(slotId)) {
        return res.status(400).json({ message: "Valid slotId is required" });
      }

      const slotObjectId = new ObjectId(slotId);

      // ১. স্লটটি এখনো খালি (isBooked: false) থাকলে তবেই অ্যাটমিকভাবে লক করুন
      const lockedSlot = await slotsCollection.findOneAndUpdate(
        { _id: slotObjectId, isBooked: false },
        {
          $set: {
            isBooked: true,
            lockedBy: req.user.email,
            lockedAt: new Date(),
          },
        },
        { returnDocument: "after" }
      );

      if (!lockedSlot) {
        return res.status(409).json({
          message: "এই স্লটটি ইতিমধ্যে বুক হয়ে গেছে। অন্য একটি স্লট বেছে নিন।",
        });
      }

      // ২. অ্যাপয়েন্টমেন্ট ডকুমেন্ট তৈরি
      const appointmentDoc = {
        slotId: slotObjectId,
        doctorId: lockedSlot.doctorId,
        doctorEmail: lockedSlot.doctorEmail,
        patientId: req.user.id,
        patientEmail: req.user.email,
        date: lockedSlot.date,
        startTime: lockedSlot.startTime,
        endTime: lockedSlot.endTime,
        fee: Number(lockedSlot.fee),
        consultationType,
        symptoms: symptoms.trim(),
        status: "pending_payment", // pending_payment -> confirmed -> completed / cancelled
        paymentStatus: "unpaid",
        createdAt: new Date(),
      };

      const insertResult = await appointmentsCollection.insertOne(appointmentDoc);

      res.status(201).json({
        message: "Appointment slot locked successfully",
        appointmentId: insertResult.insertedId,
        appointment: appointmentDoc,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to book appointment", error: error.message });
    }
  });

  // Logged-in User's Appointments (Patient / Operator / Admin)
  router.get("/my", verifyToken, async (req, res) => {
    try {
      const filter = {};
      if (req.user.role === "Patient") {
        filter.patientEmail = req.user.email;
      } else if (req.user.role === "Operator") {
        filter.doctorEmail = req.user.email;
      }

      const appointments = await appointmentsCollection
        .find(filter)
        .sort({ createdAt: -1 })
        .toArray();

      res.json({ appointments });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch appointments", error: error.message });
    }
  });

  // Cancel Appointment & Release Slot back to available
  router.patch("/:id/cancel", verifyToken, async (req, res) => {
    try {
      const { id } = req.params;
      if (!ObjectId.isValid(id)) {
        return res.status(400).json({ message: "Invalid appointment ID" });
      }

      const appt = await appointmentsCollection.findOne({ _id: new ObjectId(id) });
      if (!appt) {
        return res.status(404).json({ message: "Appointment not found" });
      }

      const isOwner =
        appt.patientEmail === req.user.email ||
        appt.doctorEmail === req.user.email ||
        req.user.role === "Admin";

      if (!isOwner) {
        return res.status(403).json({ message: "Forbidden: Not your appointment" });
      }

      if (appt.status === "cancelled") {
        return res.status(400).json({ message: "Appointment is already cancelled" });
      }

      await appointmentsCollection.updateOne(
        { _id: appt._id },
        { $set: { status: "cancelled", cancelledAt: new Date() } }
      );

      if (appt.slotId) {
        await slotsCollection.updateOne(
          { _id: new ObjectId(appt.slotId) },
          { $set: { isBooked: false, lockedBy: null, lockedAt: null } }
        );
      }

      res.json({ message: "Appointment cancelled and slot released" });
    } catch (error) {
      res.status(500).json({ message: "Failed to cancel appointment", error: error.message });
    }
  });

  return router;
}

module.exports = createAppointmentRouter;