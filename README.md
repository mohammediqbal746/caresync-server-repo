# CareSync — Next-Gen Telehealth & Specialist Care Booking Platform

CareSync is a full-stack, role-based healthcare booking and telehealth management ecosystem connecting patients with verified medical specialists, clinics, and diagnostic centers alongside an AI-driven health assistant.

- **Live Site:** https://caresync-health.vercel.app
- **Client Repository:** https://github.com/mohammediqbal746/caresync-client-repo
- **Server Repository:** https://github.com/mohammediqbal746/caresync-server-repo

## Test Credentials
- **Admin:** `admin@caresync.com` / `Admin@1234`
- **Operator (Doctor):** Register with Operator/Doctor role or use a seeded approved doctor account
- **Patient:** Register with Patient role or use a demo patient account

## Key Features
- **Authentication & RBAC:** JWT and role-based middleware (`Admin`, `Operator`, `User/Patient`) protecting `/api/appointments`, `/api/slots`, `/api/admin/*`, and `/api/analytics/operator` (`401`/`403` guards).
- **Specialist Discovery & Booking:** Search, department/fee/location filtering, sorting, pagination, and double-booking / slot collision prevention (`409 Conflict`).
- **Role-Based Dashboards:**
  - **Patient (`/dashboard/patient`):** Upcoming/completed appointments with status badges, cancellation with slot release, payment history, and receipts.
  - **Operator (`/dashboard/operator`):** Slot management without overlap, patient queue, status/prescription updates, and MongoDB aggregation analytics.
  - **Admin (`/dashboard/admin`):** Doctor verification & approval, role/account management, platform metrics, and transaction audit.
- **Payments & AI Health Assistant:** Sandbox payment callbacks (`/success`, `/fail`, `/cancel`) with transaction records, plus AI symptom triage and department recommendations with safety disclaimers.

## Local Setup

### 1. Server (`caresync-server-repo`)
```bash
git clone [https://github.com/mohammediqbal746/caresync-server-repo.git](https://github.com/mohammediqbal746/caresync-server-repo.git)
cd caresync-server-repo
npm install