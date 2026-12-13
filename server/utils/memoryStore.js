// Shared in-memory stores when MongoDB is not connected
const pendingOtps = new Map(); // mobile -> { otp, expireAt, purpose }
const verifiedMobiles = new Map(); // mobile -> verifiedUntilTimestamp
const memoryUsers = new Map(); // mobile -> { mobile, password, isVerified }
const memoryHabits = new Map(); // mobile -> Array of habit objects

module.exports = {
  pendingOtps,
  verifiedMobiles,
  memoryUsers,
  memoryHabits,
};
