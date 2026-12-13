const express = require("express");
const router = express.Router();
const {
  getHabits,
  createHabit,
  updateHabit,
  toggleHabitDate,
  deleteHabit,
  getNotifications,
  triggerHabitReminderTest,
} = require("../controllers/habitController");
const { authenticateToken } = require("../middleware/auth");

// All habit routes require valid authentication
router.use(authenticateToken);

router.get("/", getHabits);
router.get("/notifications", getNotifications);
router.post("/", createHabit);
router.put("/:id", updateHabit);
router.patch("/:id/toggle", toggleHabitDate);
router.post("/:id/remind", triggerHabitReminderTest);
router.delete("/:id", deleteHabit);

module.exports = router;
