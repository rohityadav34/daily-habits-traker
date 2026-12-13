/**
 * WhatsApp Notification Templates
 */

const formatTime12Hr = (timeStr) => {
  if (!timeStr || !timeStr.includes(":")) return "";
  const [hStr, mStr] = timeStr.split(":");
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${String(h).padStart(2, "0")}:${mStr} ${ampm}`;
};

const whatsappOtpTemplate = (otp, companyName = "Aura Habit") => {
  return `*${companyName}* Verification\n\nYour verification OTP is: *${otp}*\nValid for 10 minutes. Do not share this code with anyone.`;
};

const whatsappWelcomeTemplate = (mobile, companyName = "Aura Habit") => {
  return `Welcome to *${companyName}*!\n\nYour mobile number (+91 ${mobile}) is now verified and registered. Start building your daily streak today!`;
};

const whatsappLoginAlertTemplate = (mobile, companyName = "Aura Habit") => {
  const timeStr = new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `*${companyName} Security Alert*\n\nYou successfully signed in with +91 ${mobile} at ${timeStr}.`;
};

const whatsappHabitReminderTemplate = (
  habitName,
  startTime,
  endTime,
  companyName = "Aura Habit"
) => {
  const startFormatted = formatTime12Hr(startTime);
  const endFormatted = endTime ? formatTime12Hr(endTime) : "";
  const slot = endFormatted ? `${startFormatted} - ${endFormatted}` : startFormatted;

  return `*${companyName} Reminder*\n\nYour habit *"${habitName}"* starts in 5 minutes (${slot}).\nGet ready and keep your streak alive!`;
};

module.exports = {
  formatTime12Hr,
  whatsappOtpTemplate,
  whatsappWelcomeTemplate,
  whatsappLoginAlertTemplate,
  whatsappHabitReminderTemplate,
};
