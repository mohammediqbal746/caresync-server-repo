const express = require("express");
const cors = require("cors");
require("dotenv").config();
const { MongoClient, ServerApiVersion } = require("mongodb");

const createAuthRouter = require("./routes/authRoutes");
const createDoctorRouter = require("./routes/doctorRoutes");
const createAppointmentRouter = require("./routes/appointmentRoutes");
const createAnalyticsRouter = require("./routes/analyticsRoutes");
const createPaymentRouter = require("./routes/paymentRoutes");
const createAiRouter = require("./routes/aiRoutes");
const createAdminRouter = require("./routes/adminRoutes");
const { notFoundHandler, errorHandler } = require("./middleware/errorMiddleware");
const { verifyToken, authorizeRoles } = require("./middleware/authMiddleware");

const app = express();
const port = process.env.PORT || 5000;

// মিডলওয়্যার
app.use(cors());
app.use(express.json());

// MongoDB URI যাচাই
const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI পাওয়া যায়নি। .env ফাইল চেক করুন।");
  process.exit(1);
}

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// টেস্ট রুট (সার্ভার চালু আছে কি না দেখার জন্য)
app.get("/", (req, res) => {
  res.send("CareSync Server is running!");
});
// Health check route
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "CareSync Server",
    timestamp: new Date().toISOString(),
  });
});

async function startServer() {
  try {
    // ১. ডাটাবেজের সাথে কানেক্ট ও পিং যাচাই
    await client.connect();
    await client.db("admin").command({ ping: 1 });
    console.log("MongoDB-এর সাথে সফলভাবে কানেক্ট হয়েছে!");

    // ২. ডাটাবেজ ও কালেকশনগুলো তৈরি
    const db = client.db("caresyncDB");
    const usersCollection = db.collection("users");
    const doctorsCollection = db.collection("doctors");
    const slotsCollection = db.collection("slots");
    const appointmentsCollection = db.collection("appointments");
    const paymentsCollection = db.collection("payments");

    // ৩. Auth ও Doctor রাউট যুক্ত করা
    app.use("/api/auth", createAuthRouter(usersCollection));
    app.use(
      "/api/doctors",
      createDoctorRouter({ doctorsCollection, slotsCollection, appointmentsCollection })
    );
    app.use(
  "/api/appointments",
  createAppointmentRouter({ slotsCollection, appointmentsCollection, doctorsCollection })
);
app.use(
  "/api/analytics",
  createAnalyticsRouter({ appointmentsCollection, slotsCollection })
);
app.use(
  "/api/payments",
  createPaymentRouter({ appointmentsCollection, paymentsCollection })
);
app.use("/api/ai", createAiRouter());
app.use(
  "/api/admin",
  createAdminRouter({ usersCollection, doctorsCollection })
);

    // ৪. রোল-বেজড JWT টেস্ট রুট (Admin চেক)
    app.get("/api/admin/check", verifyToken, authorizeRoles("Admin"), (req, res) => {
      res.json({ message: "Admin access granted", user: req.user });
    });
    // ৫. 404 ও Global Error Middleware
app.use(notFoundHandler);
app.use(errorHandler);

    // 6. সার্ভার চালু করা
    app.listen(port, () => {
      console.log(`CareSync server is running on port ${port}`);
    });
  } catch (error) {
    console.error("server error:", error.message);
    process.exit(1);
  }
}

startServer();