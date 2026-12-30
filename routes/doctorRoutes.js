const express = require("express");
const { ObjectId } = require("mongodb");
const { verifyToken, authorizeRoles } = require("../middleware/authMiddleware");

function createDoctorRouter({ doctorsCollection, slotsCollection, appointmentsCollection }) {
  const router = express.Router();

  // Challenge 4: Compound Query, Filtering, Sorting & Pagination
  router.get("/", async (req, res) => {
    try {
      const {
        search = "",
        department = "",
        location = "",
        minFee,
        maxFee,
        sortBy = "rating",
        order = "desc",
        page = 1,
        limit = 6,
      } = req.query;

      const filter = { status: "approved" };

      if (department && department !== "All") {
        filter.department = department;
      }

      if (location) {
        filter.location = { $regex: location.trim(), $options: "i" };
      }

      if (search) {
        const regex = new RegExp(search.trim(), "i");
        filter.$or = [{ name: regex }, { department: regex }, { specialization: regex }];
      }

      if (minFee !== undefined || maxFee !== undefined) {
        filter.consultationFee = {};
        if (minFee !== undefined && minFee !== "") filter.consultationFee.$gte = Number(minFee);
        if (maxFee !== undefined && maxFee !== "") filter.consultationFee.$lte = Number(maxFee);
      }

      const sortDirection = order === "asc" ? 1 : -1;
      const sortMap = {
        fee: { consultationFee: sortDirection },
        experience: { experienceYears: sortDirection },
        rating: { rating: sortDirection },
      };
      const sortStage = sortMap[sortBy] || { rating: -1 };

      const pageNum = Math.max(1, Number(page) || 1);
      const limitNum = Math.min(50, Math.max(1, Number(limit) || 6));
      const skip = (pageNum - 1) * limitNum;

      const [doctors, total] = await Promise.all([
        doctorsCollection.find(filter).sort(sortStage).skip(skip).limit(limitNum).toArray(),
        doctorsCollection.countDocuments(filter),
      ]);

      res.json({
        doctors,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        },
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch doctors", error: error.message });
    }
  });

  // Single Doctor Details + Available Slots
  router.get("/:id", async (req, res) => {
    try {
      const { id } = req.params;
      if (!ObjectId.isValid(id)) {
        return res.status(400).json({ message: "Invalid doctor ID" });
      }

      const doctor = await doctorsCollection.findOne({ _id: new ObjectId(id) });
      if (!doctor) {
        return res.status(404).json({ message: "Doctor not found" });
      }

      const slots = await slotsCollection
        .find({ doctorId: id, isBooked: false })
        .sort({ date: 1, startTime: 1 })
        .toArray();

      res.json({ doctor, slots });
    } catch (error) {
      res.status(500).json({ message: "Failed to load doctor profile", error: error.message });
    }
  });

  // Operator: Create Consultation Slot (Prevents overlapping slots)
  router.post("/slots", verifyToken, authorizeRoles("Operator", "Admin"), async (req, res) => {
    try {
      const { date, startTime, endTime, fee, mode = "Online", clinicName = "" } = req.body;

      if (!date || !startTime || !endTime || fee === undefined) {
        return res.status(400).json({ message: "date, startTime, endTime, and fee are required" });
      }

      const doctorId = req.user.id;

      // একই তারিখে ওভারল্যাপিং স্লট আছে কি না চেক
      const existingSlot = await slotsCollection.findOne({
        doctorId,
        date,
        $or: [
          { startTime: { $lt: endTime }, endTime: { $gt: startTime } },
        ],
      });

      if (existingSlot) {
        return res.status(409).json({
          message: "Slot collision: You already have a slot overlapping this time range",
        });
      }

      const newSlot = {
        doctorId,
        doctorEmail: req.user.email,
        clinicName,
        date,
        startTime,
        endTime,
        fee: Number(fee),
        mode,
        isBooked: false,
        createdAt: new Date(),
      };

      const result = await slotsCollection.insertOne(newSlot);
      res.status(201).json({ message: "Slot created", slotId: result.insertedId, slot: newSlot });
    } catch (error) {
      res.status(500).json({ message: "Failed to create slot", error: error.message });
    }
  });

  return router;
}

module.exports = createDoctorRouter;