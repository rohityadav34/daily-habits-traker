const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "aura_habit_secret_key_2026_super_secure";

// Revoked JWT tokens (on logout or permanent account deletion)
const revokedTokens = new Set();

const revokeToken = (token) => {
  if (token) {
    revokedTokens.add(token);
  }
};

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access denied. Authentication token missing.",
    });
  }

  if (revokedTokens.has(token)) {
    return res.status(401).json({
      success: false,
      message: "Session has been logged out. Please sign in again.",
    });
  }

  try {
    const verified = jwt.verify(token, JWT_SECRET);
    req.user = verified;
    req.token = token;
    next();
  } catch (err) {
    return res.status(403).json({
      success: false,
      message: "Invalid or expired session token. Please sign in again.",
    });
  }
};

module.exports = { authenticateToken, revokeToken, JWT_SECRET };
