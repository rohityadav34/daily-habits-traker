const mongoose = require("mongoose");
const Habit = require("../models/habit.js");
const { memoryHabits } = require("../utils/memoryStore");
const {
  getRecentNotifications,
  sendWhatsAppHabitReminder,
} = require("../utils/whatsappService");

const formatDateString = (date = new Date()) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${dd}-${mm}-${yyyy}`;
};

const isValidTime = (timeStr) => /^([01]\d|2[0-3]):([0-5]\d)$/.test(timeStr);

const formatHabitResponse = (habit) => {
  let historyObj = {};
  if (habit.history instanceof Map) {
    historyObj = Object.fromEntries(habit.history);
  } else if (habit.history && typeof habit.history === "object") {
    historyObj = { ...habit.history };
  }

  return {
    id: String(habit._id || habit.id),
    name: habit.name,
    desc: habit.desc || "",
    color: habit.color || "purple",
    startTime: habit.startTime || "",
    endTime: habit.endTime || "",
    whatsappNotify: habit.whatsappNotify !== false,
    lastNotifiedDate: habit.lastNotifiedDate || "",
    createdAt: habit.createdAtStr || habit.createdAt || formatDateString(),
    history: historyObj,
  };
};

/**
 * GET /api/habits - Fetch all habits for logged in user
 */
const getHabits = async (req, res) => {
  try {
    const mobile = req.user.mobile;
    let list = [];

    if (mongoose.connection.readyState === 1) {
      const docs = await Habit.find({ userMobile: mobile }).sort({ createdAt: -1 });
      list = docs.map(formatHabitResponse);
    } else {
      const memList = memoryHabits.get(mobile) || [];
      list = memList.map(formatHabitResponse);
    }

    return res.status(200).json({
      success: true,
      habits: list,
      notifications: getRecentNotifications(mobile),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load habits.",
    });
  }
};

/**
 * POST /api/habits - Create a new habit with optional startTime & endTime
 */
const createHabit = async (req, res) => {
  try {
    const mobile = req.user.mobile;
    const {
      name,
      desc = "",
      color = "purple",
      startTime = "",
      endTime = "",
      whatsappNotify = true,
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter a habit name.",
      });
    }

    const cleanStart = String(startTime || "").trim();
    const cleanEnd = String(endTime || "").trim();

    if (cleanStart && !isValidTime(cleanStart)) {
      return res.status(400).json({
        success: false,
        message: "Invalid start time format.",
      });
    }

    if (cleanEnd && !isValidTime(cleanEnd)) {
      return res.status(400).json({
        success: false,
        message: "Invalid end time format.",
      });
    }

    if (cleanEnd && !cleanStart) {
      return res.status(400).json({
        success: false,
        message: "Please select a start time along with end time.",
      });
    }

    if (cleanStart && cleanEnd && cleanEnd <= cleanStart) {
      return res.status(400).json({
        success: false,
        message: "End time must be after start time.",
      });
    }

    const todayStr = formatDateString(new Date());
    let createdHabit;

    if (mongoose.connection.readyState === 1) {
      const doc = new Habit({
        userMobile: mobile,
        name: String(name).trim(),
        desc: String(desc || "").trim(),
        color,
        startTime: cleanStart,
        endTime: cleanEnd,
        whatsappNotify: Boolean(whatsappNotify),
        createdAtStr: todayStr,
        history: {},
      });
      await doc.save();
      createdHabit = formatHabitResponse(doc);
    } else {
      const newHabit = {
        id: `habit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userMobile: mobile,
        name: String(name).trim(),
        desc: String(desc || "").trim(),
        color,
        startTime: cleanStart,
        endTime: cleanEnd,
        whatsappNotify: Boolean(whatsappNotify),
        lastNotifiedDate: "",
        createdAtStr: todayStr,
        history: {},
      };
      const existing = memoryHabits.get(mobile) || [];
      memoryHabits.set(mobile, [newHabit, ...existing]);
      createdHabit = formatHabitResponse(newHabit);
    }

    return res.status(201).json({
      success: true,
      message: "Habit created successfully.",
      habit: createdHabit,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create habit.",
    });
  }
};

/**
 * PUT /api/habits/:id - Update habit details & schedule
 */
const updateHabit = async (req, res) => {
  try {
    const mobile = req.user.mobile;
    const { id } = req.params;
    const {
      name,
      desc = "",
      color = "purple",
      startTime = "",
      endTime = "",
      whatsappNotify = true,
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter a habit name.",
      });
    }

    const cleanStart = String(startTime || "").trim();
    const cleanEnd = String(endTime || "").trim();

    if (cleanStart && !isValidTime(cleanStart)) {
      return res.status(400).json({
        success: false,
        message: "Invalid start time format.",
      });
    }

    if (cleanEnd && !isValidTime(cleanEnd)) {
      return res.status(400).json({
        success: false,
        message: "Invalid end time format.",
      });
    }

    if (cleanEnd && !cleanStart) {
      return res.status(400).json({
        success: false,
        message: "Please select a start time along with end time.",
      });
    }

    if (cleanStart && cleanEnd && cleanEnd <= cleanStart) {
      return res.status(400).json({
        success: false,
        message: "End time must be after start time.",
      });
    }

    let updatedHabit = null;

    if (mongoose.connection.readyState === 1) {
      const existing = await Habit.findOne({ _id: id, userMobile: mobile });
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: "Habit not found.",
        });
      }

      // Reset daily notification lock if user changed startTime
      const startTimeChanged = existing.startTime !== cleanStart;
      existing.name = String(name).trim();
      existing.desc = String(desc || "").trim();
      existing.color = color;
      existing.startTime = cleanStart;
      existing.endTime = cleanEnd;
      existing.whatsappNotify = Boolean(whatsappNotify);
      if (startTimeChanged) {
        existing.lastNotifiedDate = "";
      }

      await existing.save();
      updatedHabit = formatHabitResponse(existing);
    } else {
      const list = memoryHabits.get(mobile) || [];
      const idx = list.findIndex((h) => String(h.id) === String(id));
      if (idx === -1) {
        return res.status(404).json({
          success: false,
          message: "Habit not found.",
        });
      }

      const startTimeChanged = list[idx].startTime !== cleanStart;
      list[idx] = {
        ...list[idx],
        name: String(name).trim(),
        desc: String(desc || "").trim(),
        color,
        startTime: cleanStart,
        endTime: cleanEnd,
        whatsappNotify: Boolean(whatsappNotify),
        lastNotifiedDate: startTimeChanged ? "" : list[idx].lastNotifiedDate,
      };
      memoryHabits.set(mobile, list);
      updatedHabit = formatHabitResponse(list[idx]);
    }

    return res.status(200).json({
      success: true,
      message: "Habit updated successfully.",
      habit: updatedHabit,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update habit.",
    });
  }
};

/**
 * PATCH /api/habits/:id/toggle - Toggle completion state for a date
 */
const toggleHabitDate = async (req, res) => {
  try {
    const mobile = req.user.mobile;
    const { id } = req.params;
    const { dateStr } = req.body;

    if (!dateStr) {
      return res.status(400).json({
        success: false,
        message: "Date is required.",
      });
    }

    let updatedHabit = null;

    if (mongoose.connection.readyState === 1) {
      const existing = await Habit.findOne({ _id: id, userMobile: mobile });
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: "Habit not found.",
        });
      }

      const wasChecked = existing.history.get(dateStr) === true;
      existing.history.set(dateStr, !wasChecked);
      await existing.save();
      updatedHabit = formatHabitResponse(existing);
    } else {
      const list = memoryHabits.get(mobile) || [];
      const idx = list.findIndex((h) => String(h.id) === String(id));
      if (idx === -1) {
        return res.status(404).json({
          success: false,
          message: "Habit not found.",
        });
      }

      const wasChecked = list[idx].history?.[dateStr] === true;
      list[idx] = {
        ...list[idx],
        history: {
          ...(list[idx].history || {}),
          [dateStr]: !wasChecked,
        },
      };
      memoryHabits.set(mobile, list);
      updatedHabit = formatHabitResponse(list[idx]);
    }

    return res.status(200).json({
      success: true,
      habit: updatedHabit,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update habit completion.",
    });
  }
};

/**
 * DELETE /api/habits/:id - Delete a habit
 */
const deleteHabit = async (req, res) => {
  try {
    const mobile = req.user.mobile;
    const { id } = req.params;

    if (mongoose.connection.readyState === 1) {
      const deleted = await Habit.findOneAndDelete({ _id: id, userMobile: mobile });
      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: "Habit not found.",
        });
      }
    } else {
      const list = memoryHabits.get(mobile) || [];
      const filtered = list.filter((h) => String(h.id) !== String(id));
      if (filtered.length === list.length) {
        return res.status(404).json({
          success: false,
          message: "Habit not found.",
        });
      }
      memoryHabits.set(mobile, filtered);
    }

    return res.status(200).json({
      success: true,
      message: "Habit deleted successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to delete habit.",
    });
  }
};

/**
 * GET /api/habits/notifications - Recent WhatsApp notifications for current user
 */
const getNotifications = async (req, res) => {
  try {
    const mobile = req.user.mobile;
    return res.status(200).json({
      success: true,
      notifications: getRecentNotifications(mobile),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load notifications.",
    });
  }
};

/**
 * POST /api/habits/:id/remind - Manually trigger WhatsApp reminder preview/test for a scheduled habit
 */
const triggerHabitReminderTest = async (req, res) => {
  try {
    const mobile = req.user.mobile;
    const { id } = req.params;
    let target = null;

    if (mongoose.connection.readyState === 1) {
      target = await Habit.findOne({ _id: id, userMobile: mobile });
    } else {
      const list = memoryHabits.get(mobile) || [];
      target = list.find((h) => String(h.id) === String(id));
    }

    if (!target) {
      return res.status(404).json({
        success: false,
        message: "Habit not found.",
      });
    }

    await sendWhatsAppHabitReminder(mobile, target);

    return res.status(200).json({
      success: true,
      message: "WhatsApp reminder sent to your registered number.",
      notifications: getRecentNotifications(mobile),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to send WhatsApp reminder.",
    });
  }
};

module.exports = {
  getHabits,
  createHabit,
  updateHabit,
  toggleHabitDate,
  deleteHabit,
  getNotifications,
  triggerHabitReminderTest,
};
