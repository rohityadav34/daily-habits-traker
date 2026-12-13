const express = require("express");
const router = express.Router();
const {
  sendOtp,
  verifyOtp,
  registerUser,
  loginUser,
  resetPassword,
  getMe,
  logoutUser,
  deleteUser,
} = require("../controllers/authController");
const { authenticateToken } = require("../middleware/auth");

// Public OTP, Register, Login & Password Reset Routes
router.post("/send-otp", sendOtp);
router.post("/verify-otp", verifyOtp);
router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/reset-password", resetPassword);

// Protected Session & Account Management Routes
router.get("/me", authenticateToken, getMe);
router.post("/logout", authenticateToken, logoutUser);
router.delete("/delete-account", authenticateToken, deleteUser);

module.exports = router;
