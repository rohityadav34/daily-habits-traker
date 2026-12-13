const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const mongoose = require("mongoose");
const authRoutes = require("./routes/authRoutes");
const habitRoutes = require("./routes/habitRoutes");
const { startHabitReminderScheduler } = require("./utils/habitReminderScheduler");

dotenv.config();

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// MongoDB Database Connection
if (process.env.MONGO_URL && process.env.MONGO_URL.trim() !== "") {
  mongoose
    .connect(process.env.MONGO_URL)
    .then(() => {
      console.log("MongoDB connected successfully.");
      startHabitReminderScheduler();
    })
    .catch((err) => {
      console.error("MongoDB connection error:", err.message);
      startHabitReminderScheduler();
    });
} else {
  console.log("MONGO_URL not configured. Running with in-memory persistence fallback.");
  startHabitReminderScheduler();
}

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/habits", habitRoutes);

app.get("/", (req, res) => {
  res.json({
    status: "Aura Habit Backend API is running",
    endpoints: {
      sendOtp: "POST /api/auth/send-otp",
      verifyOtp: "POST /api/auth/verify-otp",
      register: "POST /api/auth/register",
      login: "POST /api/auth/login",
      resetPassword: "POST /api/auth/reset-password",
      logout: "POST /api/auth/logout",
      me: "GET /api/auth/me",
      deleteAccount: "DELETE /api/auth/delete-account",
      habits: "GET/POST /api/habits",
    },
  });
});

const PORT = process.env.PORT || 5305;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
