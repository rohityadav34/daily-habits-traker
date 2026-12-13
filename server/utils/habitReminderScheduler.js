const mongoose = require("mongoose");
const Habit = require("../models/habit.js");
const { memoryHabits } = require("./memoryStore");
const { sendWhatsAppHabitReminder } = require("./whatsappService");

const formatDateString = (date) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${dd}-${mm}-${yyyy}`;
};

const parseMinutes = (timeStr) => {
  if (!timeStr || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(timeStr)) return null;
  const [h, m] = timeStr.split(":").map((n) => parseInt(n, 10));
  return h * 60 + m;
};

/**
 * Checks all habits across MongoDB (or In-Memory fallback) and sends
 * a WhatsApp notification 5 minutes before the habit's startTime.
 */
const checkAndSendReminders = async () => {
  try {
    const now = new Date();
    const todayStr = formatDateString(now);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    if (mongoose.connection.readyState === 1) {
      const scheduledHabits = await Habit.find({
        startTime: { $ne: "" },
        whatsappNotify: true,
        lastNotifiedDate: { $ne: todayStr },
      });

      for (const habit of scheduledHabits) {
        const startMinutes = parseMinutes(habit.startTime);
        if (startMinutes === null) continue;

        const diff = startMinutes - nowMinutes;
        const alreadyDoneToday = habit.history && habit.history.get(todayStr) === true;

        // Fire 1 to 5 minutes before startTime
        if (diff > 0 && diff <= 5 && !alreadyDoneToday) {
          habit.lastNotifiedDate = todayStr;
          await habit.save();
          await sendWhatsAppHabitReminder(habit.userMobile, habit);
        }
      }
    } else {
      for (const [mobile, list] of memoryHabits.entries()) {
        let updated = false;
        for (const habit of list) {
          if (!habit.startTime || habit.whatsappNotify === false) continue;
          if (habit.lastNotifiedDate === todayStr) continue;

          const startMinutes = parseMinutes(habit.startTime);
          if (startMinutes === null) continue;

          const diff = startMinutes - nowMinutes;
          const alreadyDoneToday = habit.history && habit.history[todayStr] === true;

          if (diff > 0 && diff <= 5 && !alreadyDoneToday) {
            habit.lastNotifiedDate = todayStr;
            updated = true;
            await sendWhatsAppHabitReminder(mobile, habit);
          }
        }
        if (updated) {
          memoryHabits.set(mobile, list);
        }
      }
    }
  } catch (err) {
    // Keep scheduler running smoothly even on transient errors
  }
};

let schedulerInterval = null;

const startHabitReminderScheduler = () => {
  if (schedulerInterval) return;
  // Check immediately, then every 20 seconds
  checkAndSendReminders();
  schedulerInterval = setInterval(checkAndSendReminders, 20 * 1000);
};

module.exports = {
  startHabitReminderScheduler,
  checkAndSendReminders,
};
