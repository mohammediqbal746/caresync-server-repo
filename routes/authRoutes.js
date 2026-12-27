const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

function createAuthRouter(usersCollection) {
  const router = express.Router();

  const isValidPassword = (password) =>
    typeof password === "string" &&
    password.length >= 6 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password);

  // Register (Patient বা Operator)
  router.post("/register", async (req, res) => {
    try {
      const { name, email, password, role = "Patient", profileImage = "" } = req.body;

      if (!name || !email || !password) {
        return res.status(400).json({ message: "Name, email, and password are required" });
      }

      if (!isValidPassword(password)) {
        return res.status(400).json({
          message: "Password must be at least 6 chars with 1 uppercase and 1 lowercase letter",
        });
      }

      const allowedRegisterRoles = ["Patient", "Operator"];
      const safeRole = allowedRegisterRoles.includes(role) ? role : "Patient";

      const normalizedEmail = email.trim().toLowerCase();
      const existingUser = await usersCollection.findOne({ email: normalizedEmail });
      if (existingUser) {
        return res.status(409).json({ message: "Email already registered" });
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const newUser = {
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: safeRole,
        profileImage,
        isVerifiedDoctor: safeRole === "Operator" ? false : undefined,
        createdAt: new Date(),
      };

      const result = await usersCollection.insertOne(newUser);
      const token = jwt.sign(
        { id: result.insertedId.toString(), email: normalizedEmail, role: safeRole },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
      );

      res.status(201).json({
        message: "Registration successful",
        token,
        user: {
          id: result.insertedId,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          profileImage: newUser.profileImage,
        },
      });
    } catch (error) {
      res.status(500).json({ message: "Registration failed", error: error.message });
    }
  });

  // Login
  router.post("/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required" });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const user = await usersCollection.findOne({ email: normalizedEmail });
      if (!user || !user.password) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const token = jwt.sign(
        { id: user._id.toString(), email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
      );

      res.json({
        message: "Login successful",
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          profileImage: user.profileImage || "",
        },
      });
    } catch (error) {
      res.status(500).json({ message: "Login failed", error: error.message });
    }
  });

  return router;
}

module.exports = createAuthRouter;