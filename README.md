# IronPulse Gym Management Platform (MERN)

A complete, full-stack Gym Management Platform built with **MongoDB, Express, React (Vite), Node.js, and Tailwind CSS** covering all core front-desk operations, training & nutrition, classes & QR check-in, store POS, equipment maintenance, expenses & profit analytics, reports, and a dedicated Member Portal.

---

## Key Features Implemented

### Phase 1: Core Operations
- **Authentication & RBAC**: JWT stored in `httpOnly` cookies, `bcryptjs` password hashing, `express-rate-limit` on login/reset endpoints, password reset flow, and server-enforced + UI-enforced role permissions (`owner`, `manager`, `receptionist`, `trainer`, `member`).
- **Dashboard**: Active, expired, frozen, and expiring-in-7-days counts; today's check-ins; monthly collection & pending dues in INR; 6-month revenue & 7-day check-in charts; quick alerts.
- **Members**: Add, edit, search, multi-filter (`active`, `expiring`, `expired`, `frozen`, `dues`, `inactive`), freeze (with optional expiry extension), deactivate/reactivate, photo upload, health & emergency notes, QR pass generation, and renewal rule:
  - *Renewal before expiry extends from the current expiry date; renewal after expiry starts from today (`Asia/Kolkata`).*
- **Plans**: Editable price (INR), duration (days), joining fee, flat or percentage discount, features, and active/inactive toggle.
- **Attendance**: Check-in by name, phone, member code, or QR token; attendance history; expiry & pending dues warnings on check-in; staff check-in/check-out.
- **Payments & Receipts**: Cash, UPI, Card, and Razorpay; part payments & pending dues tracking; sequential receipt numbers; server-generated **PDF receipts** (`pdfkit`). Payments are **never deleted** — only cancelled with a mandatory reason, automatically recalculating invoice dues.
- **Settings & Audit Log**: Gym details, logo upload, timings, holidays, receipt prefix/footer, and immutable audit log.

### Phase 2: Training & Staff
- **Enquiries**: Source tracking, follow-up & trial dates, status pipeline, and one-click conversion to Member.
- **Trainers & Staff**: Role management, shifts, assigned member count, staff attendance, base salary, commission rate, commission calculation, and salary payout logging.
- **Workouts & Exercise Library**: Exercise library CRUD, multi-day workout templates, and member workout assignment.
- **Diet Plans**: Reusable nutrition templates (Veg, Non-Veg, Eggetarian, Vegan, Keto), macros & water goals, and member assignment.
- **Progress Tracking**: Weight, BMI, body fat %, chest/waist/hips/arm/thigh measurements, progression chart, and progress photos with mandatory explicit consent check.
- **Classes**: Timetable scheduling, capacity tracking, member booking, waiting list, and automatic waitlist promotion upon cancellation.
- **QR Check-In Kiosk**: Camera QR scanning (`html5-qrcode`) plus USB scanner / manual token entry with instant expiry and dues alerts.

### Phase 3: Business & Member Portal
- **Store & POS**: Products inventory, low-stock alerts, POS cart checkout with atomic stock deduction, and sale cancellation (restoring stock).
- **Equipment**: Inventory, warranty & service due dates, and service/repair logs.
- **Expenses & Profit**: Operating expenses with bill upload (image/PDF) and monthly Net Profit summary (Membership + Store revenue minus Expenses).
- **Razorpay Integration**: Server order creation and HMAC-SHA256 signature verification. Runs in **clearly labelled Test Mode** when keys are missing.
- **Reminders & Announcements**: WhatsApp, SMS, and Email campaigns targeting expiring members, pending dues, or all active members, respecting per-channel member opt-outs. Runs in **Test Mode** when Twilio/SMTP keys are missing.
- **Feedback & Complaints**: Member feedback submission with ratings and staff resolution workflow.
- **Reports**: Revenue, Pending Dues, Expiring Memberships, Attendance, Trainer Commissions, and Profit & Loss with **CSV and PDF export**.
- **Member Portal**: Dedicated portal for members to view their plan, QR pass, renew online, download PDF receipts, pay dues, track attendance/workouts/diet/progress, book classes, submit feedback, and manage opt-out preferences.

---

## Setup & Installation

### 1. Prerequisites
- Node.js 18+ (tested on Node v20)
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or MongoDB Atlas URI)

### 2. Configure Environment
Copy `.env.example` to `server/.env`:
```bash
cp .env.example server/.env
```
Update `MONGO_URI` and `JWT_SECRET` in `server/.env`. Leave `RAZORPAY_*`, `TWILIO_*`, and `SMTP_*` blank to use **Test Mode**, or fill them in for live integrations.

### 3. Install Dependencies
```bash
npm run install:all
```

### 4. Seed Sample Data (50 Members + 5 Role Logins)
```bash
npm run seed
```

### 5. Run Development Servers
```bash
npm run dev
```
- Frontend (Vite): `http://localhost:5173`
- Backend API (Express): `http://localhost:5055`

### 6. Run Tests
```bash
npm test
```

---

## Demo Login Credentials (Seeded)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Owner** | `owner@ironpulse.in` | `Admin@123` |
| **Manager** | `manager@ironpulse.in` | `Manager@123` |
| **Receptionist** | `reception@ironpulse.in` | `Reception@123` |
| **Trainer** | `trainer@ironpulse.in` | `Trainer@123` |
| **Member** | `member@ironpulse.in` | `Member@123` |

---

## Project Structure
```
├── package.json            # Root scripts (dev, build, seed, test)
├── .env.example            # Environment variable template
├── server/
│   ├── src/
│   │   ├── config/         # Env & MongoDB connection
│   │   ├── middleware/     # JWT cookie auth, RBAC, rate limit, multer uploads
│   │   ├── models/         # Mongoose schemas (19 collections)
│   │   ├── routes/         # Express API routes for Phase 1-3
│   │   ├── seed/           # 50-member + 5-role seed script
│   │   └── utils/          # IST time/renewal math, billing/dues, PDFKit, audit
│   └── tests/              # Vitest unit & Supertest integration tests
└── client/
    └── src/
        ├── api/            # Fetch wrapper with credentials
        ├── components/     # Responsive glassmorphism Layout & reusable UI
        ├── context/        # Auth & Light/Dark Theme providers
        └── pages/          # All Phase 1-3 + Member Portal pages
```
