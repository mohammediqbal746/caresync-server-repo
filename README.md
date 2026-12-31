# CareSync Server

Backend API for **CareSync — Next-Gen Telehealth & Specialist Care Booking Platform**, built with Node.js, Express.js, and MongoDB.

## Tech Stack
- Node.js & Express.js
- MongoDB (Native Driver + Aggregation Pipeline)
- JWT (Role-based: `Patient`, `Operator`, `Admin`)
- SSLCommerz Payment Gateway (Sandbox / Live)
- Google Gemini API (`@google/generative-ai`)

## Key Routes
- `POST /api/auth/register`, `POST /api/auth/login`
- `GET /api/doctors`, `GET /api/doctors/:id`, `POST /api/doctors/slots`
- `POST /api/appointments`, `GET /api/appointments/my`, `PATCH /api/appointments/:id/cancel`
- `GET /api/analytics/operator`
- `POST /api/payments/init`, `GET/POST /api/payments/success`
- `POST /api/ai/symptom-check`
- `GET /api/admin/users`, `GET /api/admin/doctors`, `PATCH /api/admin/doctors/:id/status`

## Setup & Seed
```bash
npm install
node seed.js
npm run dev