require("dotenv").config();
const bcrypt = require("bcryptjs");
const { MongoClient, ServerApiVersion } = require("mongodb");

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI পাওয়া যায়নি। .env ফাইল চেক করুন।");
  process.exit(1);
}

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function runSeed() {
  try {
    await client.connect();
    const db = client.db("caresyncDB");

    const usersCollection = db.collection("users");
    const doctorsCollection = db.collection("doctors");
    const slotsCollection = db.collection("slots");

    const passwordHash = await bcrypt.hash("CareSync@123", 10);

    const demoUsers = [
      {
        name: "System Admin",
        email: "admin@caresync.app",
        password: passwordHash,
        role: "Admin",
        createdAt: new Date(),
      },
      {
        name: "Dr. Farhana Rahman",
        email: "farhana@caresync.app",
        password: passwordHash,
        role: "Operator",
        createdAt: new Date(),
      },
      {
        name: "Dr. Tariqul Islam",
        email: "tariqul@caresync.app",
        password: passwordHash,
        role: "Operator",
        createdAt: new Date(),
      },
      {
        name: "Demo Patient",
        email: "patient@caresync.app",
        password: passwordHash,
        role: "Patient",
        createdAt: new Date(),
      },
    ];

    for (const user of demoUsers) {
      await usersCollection.updateOne(
        { email: user.email },
        { $setOnInsert: user },
        { upsert: true }
      );
    }

    const existingDoctors = await doctorsCollection.countDocuments();
    if (existingDoctors === 0) {
      const doctorDocs = [
        {
          name: "Dr. Farhana Rahman",
          email: "farhana@caresync.app",
          department: "Cardiology",
          specialization: "Interventional Cardiology",
          location: "Chattogram",
          experienceYears: 9,
          consultationFee: 1200,
          rating: 4.9,
          status: "approved",
          createdAt: new Date(),
        },
        {
          name: "Dr. Tariqul Islam",
          email: "tariqul@caresync.app",
          department: "Dermatology",
          specialization: "Clinical & Cosmetic Dermatology",
          location: "Dhaka",
          experienceYears: 7,
          consultationFee: 900,
          rating: 4.7,
          status: "approved",
          createdAt: new Date(),
        },
      ];

      const inserted = await doctorsCollection.insertMany(doctorDocs);
      const docIds = Object.values(inserted.insertedIds);

      await slotsCollection.insertMany([
        {
          doctorId: docIds[0].toString(),
          doctorEmail: "farhana@caresync.app",
          clinicName: "CareSync Telehealth Hub",
          date: "2027-01-10",
          startTime: "10:00",
          endTime: "10:30",
          fee: 1200,
          mode: "Online",
          isBooked: false,
          createdAt: new Date(),
        },
        {
          doctorId: docIds[0].toString(),
          doctorEmail: "farhana@caresync.app",
          clinicName: "CareSync Telehealth Hub",
          date: "2027-01-10",
          startTime: "11:00",
          endTime: "11:30",
          fee: 1200,
          mode: "In-Person",
          isBooked: false,
          createdAt: new Date(),
        },
        {
          doctorId: docIds[1].toString(),
          doctorEmail: "tariqul@caresync.app",
          clinicName: "CareSync Dhaka Clinic",
          date: "2027-01-11",
          startTime: "16:00",
          endTime: "16:30",
          fee: 900,
          mode: "Online",
          isBooked: false,
          createdAt: new Date(),
        },
      ]);
    }

    console.log("CareSync seed data ready!");
  } catch (error) {
    console.error("Seed error:", error.message);
  } finally {
    await client.close();
  }
}

runSeed();