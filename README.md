# 🌟 Aura Habit — Full Stack Habit Tracker with Mobile OTP Verification

A modern, responsive, and secure full-stack habit tracking web application built with **React 19**, **Tailwind CSS**, **Node.js (Express)**, and **MongoDB**. Featuring real-time mobile OTP verification, password-secured accounts, permanent account deletion, streak analytics, and weekly habit progress monitoring.

---

## 🚀 Key Features

### 1. 📱 Mobile OTP Verification & Authentication
- **10-Digit Mobile Number Validation:** Supports all standard mobile numbers starting with `[6-9]`.
- **OTP Verification Flow:** Secure 4-digit OTP generation with 10-minute validity.
- **Fast2SMS / Twilio Integration:** Direct SMS delivery using pre-approved routes without complex DLT requirements.
- **Dedicated SMS Templates:** Professional branded templates (`Welcome to Aura Habit! Your verification code is...`).
- **Post-Registration Flow:** Direct seamless redirection to Sign In tab after registration with mobile pre-fill.
- **Clean English Popups:** Clean top-center notifications for all actions (`Please fill all fields.`, `Mobile and password not valid.`).

### 2. 🔐 User Security & Management
- **Password Encryption:** Passwords hashed with `bcryptjs` (salt rounds: 10).
- **JWT Authorization:** Token-based secure session handling with protected routes.
- **Permanent Account Deletion:** Clean deletion dialog with `DELETE /api/auth/delete-account` endpoint that wipes user credentials and streak history permanently.
- **Session Logout:** Instant session clear and redirect to login page.

### 3. 📊 Interactive Habit Dashboard
- **7-Day Interactive Tracker:** Weekly schedule view (Monday to Sunday) with day-by-day checkboxes.
- **Streak & Analytics Engine:** Calculates current streak, best streak overall, completion rates, and weekly progress percentage.
- **Dynamic Radial Progress Ring:** Visual SVG progress wheel highlighting completed routine tasks.
- **Confetti Celebration:** Full-screen canvas confetti animation triggered when all habits for the day are accomplished.
- **Add / Edit / Delete Habits:** Full CRUD operations with color accents (Purple, Blue, Green, Orange, Pink).

### 4. 📱 100% Responsive Design
- Optimized for mobile phones, tablets, laptops, and ultra-wide screens.
- Mobile drawer sidebar with backdrop blur and hamburger menu toggle.
- Horizontally scrollable tracker table on smaller mobile viewports.

---

## 🛠️ Tech Stack

### Frontend (Client)
- **Framework:** React 19 + Vite
- **Styling:** Tailwind CSS (v4)
- **Icons:** Lucide React
- **Routing:** React Router DOM (v7)

### Backend (Server)
- **Runtime:** Node.js (CommonJS)
- **Framework:** Express.js (v5)
- **Database:** MongoDB via Mongoose (with automated In-Memory fallback if `MONGO_URL` is omitted)
- **Security:** `bcryptjs`, `jsonwebtoken` (JWT), `cors`
- **SMS Gateways:** Fast2SMS (India) / Twilio (Global)

---

## 📁 Project Architecture

```
habit traker/
├── client/                           # React Frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Habit.jsx             # Main Dashboard, Calendar & Habits Tracker
│   │   │   └── Login.jsx             # Mobile OTP Auth, Sign In & Register Forms
│   │   ├── App.jsx                   # Protected Routes & Router Configuration
│   │   ├── main.jsx                  # React DOM Entrypoint
│   │   └── index.css                 # Global CSS & Tailwind Directives
│   ├── package.json
│   └── vite.config.js
│
├── server/                           # Express Backend (MVC Structure)
│   ├── controllers/
│   │   └── authController.js         # Business logic for OTP, Register, Login, Delete
│   ├── middleware/
│   │   └── auth.js                   # JWT Authentication Middleware
│   ├── models/
│   │   └── user.js                   # Mongoose User Schema & Model
│   ├── routes/
│   │   └── authRoutes.js             # API Endpoints Router
│   ├── templates/
│   │   └── smsTemplates.js           # Customizable SMS & OTP Text Templates
│   ├── utils/
│   │   └── smsService.js             # SMS Dispatcher (Fast2SMS / Twilio)
│   ├── .env                          # Environment Configuration
│   ├── package.json
│   └── server.js                     # Server Entry Point
│
└── README.md                         # Project Documentation
```

---

## ⚙️ Environment Configuration (`server/.env`)

Create or update your `server/.env` file with the following variables:

```env
PORT=5305
MONGO_URL=
JWT_SECRET=aura_habit_secret_key_2026_super_secure

# App / Company Branding for SMS OTP Template
APP_NAME=Aura Habit

# Fast2SMS API Key (https://www.fast2sms.com)
FAST2SMS_API_KEY=your_fast2sms_api_key_here

# Twilio (Optional Alternate)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
```

> **Note on MongoDB:** If `MONGO_URL` is left empty, the server automatically uses an In-Memory data store so you can develop and test immediately without local database setup!

---

## 🚀 Installation & Setup Guide

### Prerequisites
- Node.js (v18 or higher)
- npm or pnpm

### 1. Clone the repository
```bash
git clone <repository-url>
cd "habit traker"
```

### 2. Backend Setup & Run
```bash
cd server
npm install
npm run dev
```
*Backend runs on `http://localhost:5305`*

### 3. Frontend Setup & Run
Open a new terminal tab/window:
```bash
cd client
npm install
npm run dev
```
*Frontend runs on `http://localhost:5173`*

---

## 📡 API Reference

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/auth/send-otp` | Sends 4-digit verification code to mobile number | No |
| `POST` | `/api/auth/verify-otp` | Validates mobile number and entered OTP | No |
| `POST` | `/api/auth/register` | Creates a new user account with hashed password | No |
| `POST` | `/api/auth/login` | Authenticates user with mobile and password; returns JWT | No |
| `DELETE` | `/api/auth/delete-account` | Permanently deletes user account and records | Yes (`Bearer <token>`) |

---

## 🔒 Security Best Practices Implemented
- Passwords are encrypted with salt before storage.
- API endpoints are protected using JSON Web Tokens (JWT).
- Input verification protects against malformed numbers and blank credentials.
- OTP credentials and sensitive gateway errors are abstracted from public client view.

---

## 📄 License
ISC License. Free to use, modify, and distribute.
