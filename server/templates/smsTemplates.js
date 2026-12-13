/**
 * SMS Templates File
 * Yahan aap apne sabhi SMS message templates customize kar sakte hain.
 */

/**
 * 1. Welcome + Mobile OTP Verification SMS Template
 * @param {string} otp - 4 digit verification code
 * @param {string} companyName - Company / App name
 */
const welcomeOtpTemplate = (otp, companyName = "Aura Habit") => {
  return `Welcome to ${companyName}! 🌟\nYour mobile verification code is: ${otp}\nValid for 10 minutes. Please do not share this code with anyone.`;
};

/**
 * 2. Successful Registration Greeting Template (Optional)
 */
const registrationSuccessTemplate = (companyName = "Aura Habit") => {
  return `Congratulations! Your account has been successfully created with ${companyName}. Start building your streak today! 🔥`;
};

module.exports = {
  welcomeOtpTemplate,
  registrationSuccessTemplate,
};
