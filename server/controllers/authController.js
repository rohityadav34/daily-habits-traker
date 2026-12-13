const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/user.js");
const Habit = require("../models/habit.js");
const { sendSMS } = require("../utils/smsService");
const {
  sendWhatsAppOtp,
  sendWhatsAppWelcome,
  sendWhatsAppLoginAlert,
} = require("../utils/whatsappService");
const { revokeToken, JWT_SECRET } = require("../middleware/auth");
const {
  pendingOtps,
  verifiedMobiles,
  memoryUsers,
  memoryHabits,
} = require("../utils/memoryStore");

const isValidMobile = (mobile) => /^[6-9]\d{9}$/.test(String(mobile || "").trim());

const findUserByMobile = async (mobile, includePassword = false) => {
  if (mongoose.connection.readyState === 1) {
    const query = User.findOne({ mobile });
    return includePassword ? await query.select("+password") : await query;
  }
  return memoryUsers.get(mobile) || null;
};

/**
 * 1. Send OTP to Mobile Number (WhatsApp + SMS)
 */
const sendOtp = async (req, res) => {
  try {
    const { mobile, purpose = "register" } = req.body;

    if (!mobile || !String(mobile).trim()) {
      return res.status(400).json({
        success: false,
        message: "Please fill all fields.",
      });
    }

    const cleanMobile = String(mobile).trim();
    if (!isValidMobile(cleanMobile)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit mobile number.",
      });
    }

    // For login-otp or reset-password, ensure account exists
    if (purpose === "login" || purpose === "reset") {
      const existing = await findUserByMobile(cleanMobile);
      if (!existing) {
        return res.status(400).json({
          success: false,
          message: "Account not found with this mobile number.",
        });
      }
    }

    const otp = String(Math.floor(1000 + Math.random() * 9000));
    const expireAt = Date.now() + 10 * 60 * 1000; // 10 minutes

    pendingOtps.set(cleanMobile, { otp, expireAt, purpose });

    // Dispatch OTP via WhatsApp & SMS asynchronously (do not expose gateway errors to UI)
    sendWhatsAppOtp(cleanMobile, otp).catch(() => {});
    sendSMS(cleanMobile, otp).catch(() => {});

    return res.status(200).json({
      success: true,
      message: "OTP sent to your WhatsApp & mobile number.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to send OTP. Please try again.",
    });
  }
};

/**
 * 2. Verify OTP (Supports registration verification, OTP login, and password reset)
 */
const verifyOtp = async (req, res) => {
  try {
    const { mobile, otp, purpose = "register" } = req.body;

    if (!mobile || !otp || !String(mobile).trim() || !String(otp).trim()) {
      return res.status(400).json({
        success: false,
        message: "Please fill all fields.",
      });
    }

    const cleanMobile = String(mobile).trim();
    const record = pendingOtps.get(cleanMobile);

    if (!record) {
      return res.status(400).json({
        success: false,
        message: "No OTP found. Please request an OTP first.",
      });
    }

    if (Date.now() > record.expireAt) {
      pendingOtps.delete(cleanMobile);
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new OTP.",
      });
    }

    if (record.otp !== String(otp).trim()) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP code.",
      });
    }

    pendingOtps.delete(cleanMobile);

    // If purpose is direct WhatsApp OTP Sign In
    if (purpose === "login") {
      const user = await findUserByMobile(cleanMobile);
      if (!user) {
        return res.status(400).json({
          success: false,
          message: "Account not found with this mobile number.",
        });
      }

      const token = jwt.sign(
        { mobile: cleanMobile, jti: crypto.randomUUID() },
        JWT_SECRET,
        { expiresIn: "7d" }
      );
      sendWhatsAppLoginAlert(cleanMobile).catch(() => {});

      return res.status(200).json({
        success: true,
        message: "Signed in successfully via WhatsApp OTP.",
        token,
        user: { mobile: user.mobile },
      });
    }

    // Mark verified for 30 minutes for registration or password reset
    verifiedMobiles.set(cleanMobile, Date.now() + 30 * 60 * 1000);

    return res.status(200).json({
      success: true,
      message: "Mobile number verified successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to verify OTP. Please try again.",
    });
  }
};

/**
 * 3. Register User
 */
const registerUser = async (req, res) => {
  try {
    const { mobile, password } = req.body;

    if (!mobile || !password || !String(mobile).trim() || !String(password).trim()) {
      return res.status(400).json({
        success: false,
        message: "Please fill all fields.",
      });
    }

    const cleanMobile = String(mobile).trim();
    const verifiedUntil = verifiedMobiles.get(cleanMobile);

    if (!verifiedUntil || Date.now() > verifiedUntil) {
      verifiedMobiles.delete(cleanMobile);
      return res.status(400).json({
        success: false,
        message: "Mobile number not verified. Please verify OTP first.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters.",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    if (mongoose.connection.readyState === 1) {
      const existing = await User.findOne({ mobile: cleanMobile });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: "Mobile number already registered. Please sign in.",
        });
      }

      const newUser = new User({
        mobile: cleanMobile,
        password: hashedPassword,
        isVerified: true,
      });
      await newUser.save();
    } else {
      if (memoryUsers.has(cleanMobile)) {
        return res.status(400).json({
          success: false,
          message: "Mobile number already registered. Please sign in.",
        });
      }
      memoryUsers.set(cleanMobile, {
        mobile: cleanMobile,
        password: hashedPassword,
        isVerified: true,
      });
    }

    verifiedMobiles.delete(cleanMobile);

    // Send WhatsApp Welcome Notification
    sendWhatsAppWelcome(cleanMobile).catch(() => {});

    return res.status(201).json({
      success: true,
      message: "Account registered successfully. Please sign in.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Registration failed. Please try again.",
    });
  }
};

/**
 * 4. Login User (Mobile + Password) + WhatsApp Security Alert
 */
const loginUser = async (req, res) => {
  try {
    const { mobile, password } = req.body;

    if (!mobile || !password || !String(mobile).trim() || !String(password).trim()) {
      return res.status(400).json({
        success: false,
        message: "Please fill all fields.",
      });
    }

    const cleanMobile = String(mobile).trim();
    const user = await findUserByMobile(cleanMobile, true);
    const userPasswordHash = user ? user.password : null;

    if (!user || !userPasswordHash) {
      return res.status(400).json({
        success: false,
        message: "Mobile and password not valid.",
      });
    }

    const isMatch = await bcrypt.compare(password, userPasswordHash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Mobile and password not valid.",
      });
    }

    const token = jwt.sign(
      { mobile: cleanMobile, jti: crypto.randomUUID() },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    // Send WhatsApp Login Notification asynchronously
    sendWhatsAppLoginAlert(cleanMobile).catch(() => {});

    return res.status(200).json({
      success: true,
      message: "Signed in successfully.",
      token,
      user: { mobile: user.mobile },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Sign in failed. Please try again.",
    });
  }
};

/**
 * 5. Reset Password (after OTP verification)
 */
const resetPassword = async (req, res) => {
  try {
    const { mobile, newPassword } = req.body;

    if (!mobile || !newPassword || !String(mobile).trim() || !String(newPassword).trim()) {
      return res.status(400).json({
        success: false,
        message: "Please fill all fields.",
      });
    }

    const cleanMobile = String(mobile).trim();
    const verifiedUntil = verifiedMobiles.get(cleanMobile);

    if (!verifiedUntil || Date.now() > verifiedUntil) {
      verifiedMobiles.delete(cleanMobile);
      return res.status(400).json({
        success: false,
        message: "Mobile number not verified. Please verify OTP first.",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters.",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    if (mongoose.connection.readyState === 1) {
      const updated = await User.findOneAndUpdate(
        { mobile: cleanMobile },
        { password: hashedPassword },
        { new: true }
      );
      if (!updated) {
        return res.status(400).json({
          success: false,
          message: "Account not found.",
        });
      }
    } else {
      const user = memoryUsers.get(cleanMobile);
      if (!user) {
        return res.status(400).json({
          success: false,
          message: "Account not found.",
        });
      }
      memoryUsers.set(cleanMobile, { ...user, password: hashedPassword });
    }

    verifiedMobiles.delete(cleanMobile);

    return res.status(200).json({
      success: true,
      message: "Password updated successfully. Please sign in.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to reset password. Please try again.",
    });
  }
};

/**
 * 6. Get Current Authenticated User
 */
const getMe = async (req, res) => {
  try {
    const mobile = req.user.mobile;
    const user = await findUserByMobile(mobile);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account no longer exists.",
      });
    }

    return res.status(200).json({
      success: true,
      user: { mobile: user.mobile },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to verify session.",
    });
  }
};

/**
 * 7. Logout User (Revokes active token)
 */
const logoutUser = async (req, res) => {
  try {
    revokeToken(req.token);
    return res.status(200).json({
      success: true,
      message: "Logged out successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Logout failed. Please try again.",
    });
  }
};

/**
 * 8. Delete User & All Habits Permanently
 */
const deleteUser = async (req, res) => {
  try {
    const mobile = req.user.mobile;

    if (mongoose.connection.readyState === 1) {
      await User.findOneAndDelete({ mobile });
      await Habit.deleteMany({ userMobile: mobile });
    }

    memoryUsers.delete(mobile);
    memoryHabits.delete(mobile);
    pendingOtps.delete(mobile);
    verifiedMobiles.delete(mobile);
    revokeToken(req.token);

    return res.status(200).json({
      success: true,
      message: "Account and all habits permanently deleted.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to delete account.",
    });
  }
};

module.exports = {
  sendOtp,
  verifyOtp,
  registerUser,
  loginUser,
  resetPassword,
  getMe,
  logoutUser,
  deleteUser,
};
