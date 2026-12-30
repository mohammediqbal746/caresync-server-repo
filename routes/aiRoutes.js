const express = require("express");
const { GoogleGenerativeAI } = require("@google/generative-ai");

function createAiRouter() {
  const router = express.Router();

  // Symptom Checker & Specialist Recommender
  router.post("/symptom-check", async (req, res) => {
    try {
      const { symptoms } = req.body;

      if (!symptoms || !symptoms.trim()) {
        return res.status(400).json({ message: "অনুগ্রহ করে আপনার লক্ষণগুলো লিখুন।" });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          message: "GEMINI_API_KEY .env ফাইলে সেট করা নেই।",
        });
      }

      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

      const prompt = `
You are CareSync's helpful telehealth assistant.
A patient described these symptoms: "${symptoms.trim()}".

Respond clearly in Bangla (with specialist department names in English inside parentheses if helpful) covering:
1. Suggested medical specialist/department to consult (e.g., Cardiologist, Dermatologist, General Physician, Neurologist).
2. 2-3 brief general self-care tips while waiting for the appointment.
3. A short disclaimer that this is informational and not a final medical diagnosis.

Keep it concise, friendly, and easy to read.
      `;

      const result = await model.generateContent(prompt);
      const responseText = result.response.text();

      res.json({
        symptoms: symptoms.trim(),
        advice: responseText,
      });
    } catch (error) {
      res.status(500).json({
        message: "AI পরামর্শ তৈরি করতে সমস্যা হয়েছে।",
        error: error.message,
      });
    }
  });

  return router;
}

module.exports = createAiRouter;