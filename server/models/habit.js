const mongoose = require("mongoose");

const habitSchema = new mongoose.Schema(
  {
    userMobile: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    desc: {
      type: String,
      default: "",
      trim: true,
      maxlength: 160,
    },
    color: {
      type: String,
      enum: ["purple", "blue", "green", "orange", "pink"],
      default: "purple",
    },
    startTime: {
      type: String,
      default: "",
      trim: true, // Format: "HH:MM" (24-hour, e.g., "06:30")
    },
    endTime: {
      type: String,
      default: "",
      trim: true, // Format: "HH:MM" (24-hour, e.g., "07:00")
    },
    whatsappNotify: {
      type: Boolean,
      default: true,
    },
    lastNotifiedDate: {
      type: String,
      default: "", // Format: "DD-MM-YYYY"
    },
    createdAtStr: {
      type: String,
      default: "",
    },
    history: {
      type: Map,
      of: Boolean,
      default: {},
    },
  },
  { timestamps: true }
);

const Habit = mongoose.models.Habit || mongoose.model("Habit", habitSchema);

module.exports = Habit;
