const jwt = require("jsonwebtoken");
const { redisClient } = require("../services/redis");

const ACCESS_LEVELS = Object.freeze({ view: 0, manage: 1, sensitive: 2 });

const requireAdminPermission = (requiredLevel = "view") => (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ code: "ADMIN_ACCESS_REQUIRED", message: "Admin access is required." });
  }

  const currentLevel = req.user.adminAccessLevel || "manage";
  if (req.user.isPlatformOwner === true || (
    ACCESS_LEVELS[currentLevel] !== undefined &&
    ACCESS_LEVELS[currentLevel] >= ACCESS_LEVELS[requiredLevel]
  )) {
    return next();
  }

  return res.status(403).json({
    code: "ADMIN_PERMISSION_REQUIRED",
    message: `The ${requiredLevel} admin permission is required for this action.`,
    requiredLevel,
  });
};

const requirePlatformOwner = (req, res, next) => {
  if (!req.user || req.user.role !== "admin" || req.user.isPlatformOwner !== true) {
    return res.status(403).json({ code: "PLATFORM_OWNER_REQUIRED", message: "Only the platform owner can manage admin permissions." });
  }
  return next();
};

const requireSensitiveActionOtp = async (req, res, next) => {
  const token = req.get("x-admin-sensitive-token");
  if (!token) {
    return res.status(403).json({ code: "SENSITIVE_OTP_REQUIRED", message: "Verify a fresh OTP before this sensitive action." });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = String(req.user?._id || req.user?.id || "");
    if (decoded.scope !== "admin_sensitive" || decoded.sub !== userId || !decoded.jti) {
      return res.status(403).json({ code: "SENSITIVE_OTP_INVALID", message: "This sensitive-action authorization is invalid." });
    }

    const key = `admin-sensitive-action-used:${decoded.jti}`;
    const stored = await redisClient.set(key, "1", { NX: true, EX: 300 });
    if (stored !== "OK") {
      return res.status(403).json({ code: "SENSITIVE_OTP_USED", message: "This OTP authorization has already been used. Verify a new OTP." });
    }

    req.sensitiveOtpVerified = true;
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError" || error.name === "NotBeforeError") {
      return res.status(403).json({ code: "SENSITIVE_OTP_EXPIRED", message: "Sensitive-action authorization expired. Verify a new OTP." });
    }
    console.error("Sensitive admin authorization error:", error);
    return res.status(500).json({ message: "Unable to validate sensitive-action authorization." });
  }
};

module.exports = { requireAdminPermission, requirePlatformOwner, requireSensitiveActionOtp };
