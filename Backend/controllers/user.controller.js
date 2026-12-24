const jwt = require("jsonwebtoken");
const userModel = require("../models/user.model");
const crypto = require("crypto");
const sanitize = require("mongo-sanitize");
const bcrypt = require("bcryptjs");
const axios = require("axios");
const { registerSchema, loginSchema, completeProfileSchema, profileSchema } = require("../config/zod");
const { redisClient } = require("../services/redis");
const ROLES = require("../constants/roles");
const refreshSessionModel = require("../models/refreshSession.model");
const {
  createAccessToken,
  getLegacyRefreshUserId,
  hashRefreshToken,
  issueAuthTokens,
  rotateRefreshSession,
  clearAuthCookies,
  setAuthCookies,
} = require("../config/generateToken");
const userDetailsModel = require("../models/userDetails.model");

const apitxtAuthKey = process.env.APITXT_AUTH_KEY || process.env.apitxtAuthKey || process.env.authkey || null;
const apitxtApiKey = process.env.APITXT_API_KEY || process.env.apitxtApiKey || process.env.apiKey || null;
const apitxtSenderId = process.env.APITXT_SENDER_ID || process.env.apitxtSenderId || "APITXT";
const apitxtSmsUrl = process.env.APITXT_SMS_URL || process.env.apitxtSmsUrl || "https://www.apitxt.com/api/sendmsg.php";
const apitxtRoute = process.env.APITXT_ROUTE || process.env.apitxtRoute || "4";
const apitxtCountry = process.env.APITXT_COUNTRY || process.env.apitxtCountry || "91";

const OTP_TTL_SECONDS = 300;
const OTP_ATTEMPT_LIMIT = 5;
const OTP_BLOCK_DURATION_SECONDS = 600;
const OTP_RATE_LIMIT_SECONDS = 60;
const OTP_RESEND_LIMIT = 5;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const isNativeClient = (req) => req.get("x-client-platform") === "capacitor";

const generateOtp = () => crypto.randomInt(100000, 1000000).toString();
const getActiveOtpKey = (phone, purpose) => {
  const prefix = purpose === "login"
    ? "verify-login-token"
    : purpose === "admin-sensitive"
      ? "verify-admin-sensitive-token"
      : "verify-register-token";
  return `${prefix}:${phone}`;
};
const isLocalFallbackMode = () =>
  process.env.NODE_ENV === "development" ||
  process.env.NODE_ENV === "test" ||
  (process.env.NODE_ENV !== "production" &&
    (process.env.OTP_SMS_FALLBACK === "true" || process.env.LOCALHOST === "true"));

const getPlayReviewOtpConfig = () => {
  if (process.env.PLAY_REVIEW_MODE !== "true") {
    return null;
  }

  const phone = userModel.normalizePhone(process.env.PLAY_REVIEW_PHONE);
  const otp = process.env.PLAY_REVIEW_OTP;
  if (!/^\d{10}$/.test(phone) || !/^\d{6}$/.test(otp || "")) {
    throw new Error("Play review OTP requires a valid PLAY_REVIEW_PHONE and six-digit PLAY_REVIEW_OTP.");
  }

  return { phone, otp };
};

const createValidationErrorResponse = (validation) => {
  const zodError = validation.error;
  let firstErrorMessage = "Validation Failed";
  let allError = [];

  if (zodError?.issues && Array.isArray(zodError.issues)) {
    allError = zodError.issues.map((issue) => ({
      field: issue.path ? issue.path.join(".") : "unknown",
      message: issue.message || "validation error",
      code: issue.code || "validation_error",
    }));
    firstErrorMessage = allError[0]?.message || "Validation Failed";
  }

  return {
    status: 400,
    body: {
      message: firstErrorMessage,
      errors: allError,
    },
  };
};

const isValidUserRole = (role) => Object.values(ROLES).includes(role);

const getOtpDeliveryErrorResponse = (error) => {
  if (error?.code === "SMS_PROVIDER_PAYMENT_REQUIRED") {
    return {
      status: 503,
      body: {
        code: error.code,
        message: "SMS delivery is temporarily unavailable. Please check the SMS provider account balance or billing.",
      },
    };
  }

  if (error?.code === "SMS_PROVIDER_FAILURE") {
    return {
      status: 502,
      body: {
        code: error.code,
        message: "SMS delivery failed. Please try again later.",
      },
    };
  }

  return null;
};

const logAuthEvent = async (event, payload) => {
  try {
    if (typeof redisClient?.lPush !== "function") {
      return;
    }

    await redisClient.lPush("auth-events", JSON.stringify({ event, payload, timestamp: Date.now() }));
    await redisClient.lTrim("auth-events", 0, 99);
  } catch (error) {
    console.error("Auth event logging error:", error);
  }
};

const sendOtpSms = async (phone, otp) => {
  const normalizedPhone = userModel.normalizePhone(phone);
  const cleanPhone = String(normalizedPhone || "").replace(/\D/g, "");
  const apitxtPhone = cleanPhone.startsWith("91") ? cleanPhone : `91${cleanPhone}`;

  if (!apitxtAuthKey) {
    if (isLocalFallbackMode()) {
      console.log("[OTP] APITxT config missing; continuing in local fallback mode.");
      return true;
    }

    throw new Error("APITxT SMS configuration is missing.");
  }

  if (!apitxtPhone || apitxtPhone.length < 10) {
    const error = new Error("APITxT SMS failed: invalid mobile number.");
    error.code = "SMS_INVALID_PHONE";
    throw error;
  }

  const requestBody = new URLSearchParams({
    authkey: apitxtAuthKey,
    mobile: apitxtPhone,
    mobiles: apitxtPhone,
    otp: String(otp),
    message: `Your OTP is: ${otp}`,
    sender: apitxtSenderId,
    route: apitxtRoute,
    country: apitxtCountry,
    response: "json",
  });

  const headers = {
    "Content-Type": "application/x-www-form-urlencoded",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36",
    Origin: "https://apitxt.com",
    Referer: "https://apitxt.com/",
    "X-Requested-With": "XMLHttpRequest",
    "sec-fetch-mode": "cors",
    "sec-fetch-site": "same-origin",
  };

  if (apitxtApiKey && !String(apitxtApiKey).startsWith("your_")) {
    headers.Authorization = `Bearer ${apitxtApiKey}`;
  }

  try {
    const response = await axios.post(apitxtSmsUrl, requestBody.toString(), {
      headers,
      timeout: 20000,
    });

    const responseData = response?.data || {};
    const responseStatus = responseData?.status ?? response?.status;
    const isSuccessResponse =
      responseStatus === "success" ||
      responseStatus === "SUCCESS" ||
      responseStatus === 200 ||
      Number(responseStatus) === 200;

    if (!isSuccessResponse) {
      const error = new Error("APITxT SMS provider rejected the request.");
      error.code = "SMS_PROVIDER_FAILURE";
      error.providerStatus = responseStatus;
      throw error;
    }

    return true;
  } catch (error) {
    if (isLocalFallbackMode()) {
      console.warn(`[OTP] SMS provider unavailable in local fallback mode (${error?.code || error?.response?.status || "unknown"}).`);
      return true;
    }

    const providerStatus = error?.response?.status || error?.providerStatus;
    const safeError = new Error(
      providerStatus === 402
        ? "SMS provider requires payment or sufficient balance."
        : "SMS provider request failed.",
    );
    safeError.code =
      providerStatus === 402
        ? "SMS_PROVIDER_PAYMENT_REQUIRED"
        : "SMS_PROVIDER_FAILURE";
    if (Number.isInteger(providerStatus)) {
      safeError.providerStatus = providerStatus;
    }
    throw safeError;
  }
};

const issueOtp = async ({ phone, role, purpose }) => {
  const normalizedPhone = userModel.normalizePhone(phone);
  const reviewConfig = getPlayReviewOtpConfig();
  const isPlayReviewLogin =
    purpose === "login" &&
    reviewConfig?.phone === normalizedPhone;
  const otp = isPlayReviewLogin ? reviewConfig.otp : generateOtp();
  const hashedOtp = await bcrypt.hash(otp, 10);
  const activeOtpKey = getActiveOtpKey(normalizedPhone, purpose);
  const attemptKey = `otp-attempt:${normalizedPhone}:${purpose}`;
  const resendKey = `otp-resend:${normalizedPhone}:${purpose}`;
  const cooldownKey = `otp-cooldown:${normalizedPhone}:${purpose}`;

  const currentResends = parseInt((await redisClient.get(resendKey)) || "0", 10);
  if (currentResends >= OTP_RESEND_LIMIT) {
    return { status: 429, body: { message: "Too many OTP resends. Please wait before trying again." } };
  }

  if (await redisClient.get(cooldownKey)) {
    return { status: 429, body: { message: "Please wait before requesting another OTP." } };
  }

  const dataToStore = JSON.stringify({ phone: normalizedPhone, role, otp: hashedOtp, purpose, createdAt: Date.now() });
  await redisClient.set(activeOtpKey, dataToStore, { EX: OTP_TTL_SECONDS });
  await redisClient.del(attemptKey);
  await redisClient.set(resendKey, currentResends + 1, { EX: OTP_RESEND_COOLDOWN_SECONDS });
  await redisClient.set(cooldownKey, "true", { EX: OTP_RESEND_COOLDOWN_SECONDS });
  if (!isPlayReviewLogin) {
    try {
      await sendOtpSms(normalizedPhone, otp);
    } catch (error) {
      await redisClient.del(activeOtpKey, attemptKey);
      throw error;
    }
  }

  await logAuthEvent(isPlayReviewLogin ? "play_review_otp_ready" : "otp_sent", {
    phone: normalizedPhone,
    purpose,
  });

  return {
    status: 202,
    body: {
      message: isPlayReviewLogin
        ? "Review verification code is ready."
        : "OTP sent successfully.",
    },
  };
};

const verifyOtpAgainstStoredValue = async ({ phone, otp, purpose }) => {
  const normalizedPhone = userModel.normalizePhone(phone);
  const activeOtpKey = getActiveOtpKey(normalizedPhone, purpose);
  const attemptKey = `otp-attempt:${normalizedPhone}:${purpose}`;

  const storedData = await redisClient.get(activeOtpKey);
  if (!storedData) {
    return {
      status: 400,
      body: {
        code: "OTP_EXPIRED",
        message: "OTP expired. Please request a new one.",
      },
    };
  }

  const parsed = JSON.parse(storedData);
  const currentAttempts = parseInt((await redisClient.get(attemptKey)) || "0", 10);
  if (currentAttempts >= OTP_ATTEMPT_LIMIT) {
    return {
      status: 429,
      body: {
        code: "OTP_BLOCKED",
        message: "Too many OTP attempts. Please try again after 10 minutes.",
      },
    };
  }
  

  const isValidOtp = await bcrypt.compare(otp, parsed.otp);
  if (!isValidOtp) {
    const attempts = await redisClient.incr(attemptKey);
    if (attempts === 1) {
      await redisClient.expire(attemptKey, OTP_BLOCK_DURATION_SECONDS);
    }

    if (attempts >= OTP_ATTEMPT_LIMIT) {
      return {
        status: 429,
        body: {
          code: "OTP_BLOCKED",
          message: "Too many OTP attempts. Please try again after 10 minutes.",
        },
      };
    }

    return {
      status: 400,
      body: {
        code: "OTP_INVALID",
        message: "Invalid OTP. Please try again.",
        attemptsRemaining: OTP_ATTEMPT_LIMIT - attempts,
      },
    };
  }

  await redisClient.del(activeOtpKey);
  await redisClient.del(attemptKey);

  return { status: 200, body: parsed };
};

const registerUser = async (req, res) => {
  const sanitizedBody = sanitize(req.body);
  const validation = registerSchema.safeParse(sanitizedBody);

  if (!validation.success) {
    const errorResponse = createValidationErrorResponse(validation);
    return res.status(errorResponse.status).json(errorResponse.body);
  }

  try {
    const { phone, role } = validation.data;
    const normalizedPhone = userModel.normalizePhone(phone);

    const phoneRateLimitKey = `register-rate-limit:phone:${normalizedPhone}`;
    const ipRateLimitKey = `register-rate-limit:ip:${req.ip}`;

    if (
      (await redisClient.get(phoneRateLimitKey)) ||
      (await redisClient.get(ipRateLimitKey))
    ) {
      return res.status(429).json({ message: "Too many requests. Please try again later." });
    }

    const existingUser = await userModel.findOne({ phone: normalizedPhone });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists, please login instead." });
    }

    const otpResult = await issueOtp({ phone: normalizedPhone, role, purpose: "register" });
    if (otpResult.status !== 202) {
      return res.status(otpResult.status).json(otpResult.body);
    }

    await redisClient.set(phoneRateLimitKey, "true", { EX: OTP_RATE_LIMIT_SECONDS });
    await redisClient.set(ipRateLimitKey, "true", { EX: OTP_RATE_LIMIT_SECONDS });

    return res.status(otpResult.status).json(
  otpResult.body
);
  } catch (error) {
    const otpErrorResponse = getOtpDeliveryErrorResponse(error);
    if (otpErrorResponse) {
      console.error("Register OTP delivery failed:", {
        code: error.code,
        providerStatus: error.providerStatus,
      });
      return res.status(otpErrorResponse.status).json(otpErrorResponse.body);
    }
    console.error("Register error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const verifyOtp = async (req, res) => {
  try {
    const sanitizedBody = sanitize(req.body);
    const { phone, otp } = sanitizedBody;
    const normalizedPhone = userModel.normalizePhone(phone);

    if (!normalizedPhone || !otp) {
      return res.status(400).json({ message: "Phone and OTP are required." });
    }

    const verification = await verifyOtpAgainstStoredValue({ phone: normalizedPhone, otp, purpose: "register" });
    if (verification.status !== 200) {
      return res.status(verification.status).json(verification.body);
    }

    const parsed = verification.body;
    const existingUser = await userModel.findOne({ phone: normalizedPhone });
    if (existingUser) {
      await logAuthEvent("registration_conflict", { phone: normalizedPhone });
      return res.status(400).json({ message: "User already exists, please login instead." });
    }

    const newUser = await userModel.create({
      phone: parsed.phone,
      role: parsed.role || ROLES.CUSTOMER,
      isVerified: true,
      isBlocked: false,
      isDeleted: false,
      lastLogin: Date.now(),
    });

    const tokens = await issueAuthTokens(newUser.id, res, { native: isNativeClient(req) });
    await logAuthEvent("register_verified", { userId: newUser.id, phone: normalizedPhone });

    res.status(200).json({ message: "Registration successful.", user: newUser, tokens });
  } catch (error) {
    console.error("Verify OTP error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const loginUser = async (req, res) => {
  const sanitizedBody = sanitize(req.body);
  const validation = loginSchema.safeParse(sanitizedBody);

  if (!validation.success) {
    const errorResponse = createValidationErrorResponse(validation);
    return res.status(errorResponse.status).json(errorResponse.body);
  }

  try {
    const { phone } = validation.data;
    const normalizedPhone = userModel.normalizePhone(phone);
    const existingUser = await userModel.findOne({ phone: normalizedPhone });

    if (!existingUser) {
      return res.status(404).json({ message: "No account found. Please register first." });
    }

    if (existingUser.isBlocked || existingUser.isDeleted) {
      return res.status(403).json({ message: "This account is unavailable." });
    }

    if (!isValidUserRole(existingUser.role)) {
      return res.status(400).json({
        code: "INVALID_ACCOUNT_ROLE",
        message: "This account has an invalid role. Please contact support.",
      });
    }

    const otpResult = await issueOtp({ phone: normalizedPhone, role: existingUser.role, purpose: "login" });
    if (otpResult.status !== 202) {
      return res.status(otpResult.status).json(otpResult.body);
    }

    return res.status(otpResult.status).json(otpResult.body);
  } catch (error) {
    const otpErrorResponse = getOtpDeliveryErrorResponse(error);
    if (otpErrorResponse) {
      console.error("Login OTP delivery failed:", {
        code: error.code,
        providerStatus: error.providerStatus,
      });
      return res.status(otpErrorResponse.status).json(otpErrorResponse.body);
    }
    console.error("Login error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const verifyLoginOtp = async (req, res) => {
  try {
    const sanitizedBody = sanitize(req.body);
    const { phone, otp } = sanitizedBody;
    const normalizedPhone = userModel.normalizePhone(phone);

    if (!normalizedPhone || !otp) {
      return res.status(400).json({ message: "Phone and OTP are required." });
    }

    const verification = await verifyOtpAgainstStoredValue({ phone: normalizedPhone, otp, purpose: "login" });
    if (verification.status !== 200) {
      return res.status(verification.status).json(verification.body);
    }

    const parsed = verification.body;
    const user = await userModel.findOne({ phone: userModel.normalizePhone(parsed.phone) });

    if (!user || user.isBlocked || user.isDeleted) {
      return res.status(403).json({ message: "This account is unavailable." });
    }

    if (!isValidUserRole(user.role)) {
      return res.status(400).json({
        code: "INVALID_ACCOUNT_ROLE",
        message: "This account has an invalid role. Please contact support.",
      });
    }

    user.lastLogin = Date.now();
    await user.save();

    const tokens = await issueAuthTokens(user.id, res, { native: isNativeClient(req) });
    await logAuthEvent("login_verified", { userId: user.id, phone: normalizedPhone });

    res.status(200).json({ message: "Login successful.", user, tokens });
  } catch (error) {
    console.error("Verify login OTP error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const requestAdminSensitiveOtp = async (req, res) => {
  const user = req.user;
  if (!user || user.role !== ROLES.ADMIN || (
    user.isPlatformOwner !== true &&
    !["manage", "sensitive"].includes(user.adminAccessLevel || "manage")
  )) {
    return res.status(403).json({ code: "SENSITIVE_ADMIN_REQUIRED", message: "Manage permission is required to request an additional verification code." });
  }
  const phone = userModel.normalizePhone(user.phone);
  if (!phone) return res.status(400).json({ message: "An active phone number is required for OTP verification." });

  try {
    const result = await issueOtp({ phone, role: ROLES.ADMIN, purpose: "admin-sensitive" });
    return res.status(result.status).json(result.body);
  } catch (error) {
    const otpErrorResponse = getOtpDeliveryErrorResponse(error);
    if (otpErrorResponse) {
      console.error("Sensitive admin OTP delivery failed:", {
        code: error.code,
        providerStatus: error.providerStatus,
      });
      return res.status(otpErrorResponse.status).json(otpErrorResponse.body);
    }
    console.error("Sensitive admin OTP request failed:", error);
    return res.status(500).json({ message: "Unable to send a sensitive-action OTP." });
  }
};

const verifyAdminSensitiveOtp = async (req, res) => {
  const user = req.user;
  if (!user || user.role !== ROLES.ADMIN || (
    user.isPlatformOwner !== true &&
    !["manage", "sensitive"].includes(user.adminAccessLevel || "manage")
  )) {
    return res.status(403).json({ code: "SENSITIVE_ADMIN_REQUIRED", message: "Manage permission is required to verify an additional authorization code." });
  }

  const phone = userModel.normalizePhone(user.phone);
  const otp = String(sanitize(req.body?.otp) || "").trim();
  if (!phone || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({ message: "Enter the six-digit OTP sent to your admin phone." });
  }

  try {
    const verification = await verifyOtpAgainstStoredValue({ phone, otp, purpose: "admin-sensitive" });
    if (verification.status !== 200 || verification.body.role !== ROLES.ADMIN) {
      return res.status(verification.status === 200 ? 403 : verification.status).json(
        verification.status === 200
          ? { code: "SENSITIVE_OTP_INVALID", message: "This OTP is not valid for an admin action." }
          : verification.body,
      );
    }

    const sensitiveActionToken = jwt.sign(
      { scope: "admin_sensitive", jti: crypto.randomBytes(24).toString("hex") },
      process.env.JWT_SECRET,
      { subject: String(user._id), expiresIn: "5m" },
    );
    await logAuthEvent("admin_sensitive_otp_verified", { userId: String(user._id) });
    return res.json({ sensitiveActionToken, expiresIn: 300 });
  } catch (error) {
    console.error("Sensitive admin OTP verification failed:", error);
    return res.status(500).json({ message: "Unable to verify the sensitive-action OTP." });
  }
};

const resendOtp = async (req, res) => {
  try {
    const sanitizedBody = sanitize(req.body);
    const { phone, purpose } = sanitizedBody;
    const normalizedPhone = userModel.normalizePhone(phone);

    if (!normalizedPhone || !["register", "login"].includes(purpose)) {
      return res.status(400).json({ message: "Phone and purpose are required." });
    }

    let accountRole;
    if (purpose === "register") {
      const existingUser = await userModel.findOne({ phone: normalizedPhone });
      if (existingUser) {
        return res.status(400).json({ message: "User already exists, please login instead." });
      }
    } else {
      const existingUser = await userModel.findOne({ phone: normalizedPhone });
      if (!existingUser || existingUser.isBlocked || existingUser.isDeleted) {
        return res.status(404).json({ message: "No active account found." });
      }
      accountRole = existingUser.role;
    }

    const otpResult = await issueOtp({
      phone: normalizedPhone,
      role: purpose === "register" ? ROLES.CUSTOMER : accountRole,
      purpose,
    });
    if (otpResult.status !== 202) {
      return res.status(otpResult.status).json(otpResult.body);
    }

    return res.status(otpResult.status).json(otpResult.body);
  } catch (error) {
    console.error("Resend OTP error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const myProfile = async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await userModel.findById(userId).select("-password");
    const userDetails = await userDetailsModel.findOne({ userId }).sort({ isDefault: -1, createdAt: 1 });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const userData = user.toObject();
    const userDetailsData = userDetails?.toObject() || null;
    if (userData.fullName === undefined && userDetailsData?.fullName) {
      userData.fullName = userDetailsData.fullName;
    }
    if (userData.email === undefined && userDetailsData?.email) {
      userData.email = userDetailsData.email;
    }
    if (userDetailsData) {
      if (userData.fullName !== undefined) {
        userDetailsData.fullName = userData.fullName;
      }
      if (userData.email !== undefined) {
        userDetailsData.email = userData.email;
      }
    }

    return res.status(200).json({
      message: "Profile retrieved successfully.",
      user: userData,
      userDetails: userDetailsData,
    });
  } catch (error) {
    console.error("My profile error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const updateProfile = async (req, res) => {
  const validation = profileSchema.safeParse(sanitize(req.body || {}));
  if (!validation.success) {
    const issues = validation.error.issues || [];
    return res.status(400).json({
      message: issues[0]?.message || "Please check your profile details.",
      errors: issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  try {
    const { fullName, email } = validation.data;
    const update = { $set: { fullName } };
    if (email) {
      update.$set.email = email.toLowerCase();
    } else {
      update.$set.email = null;
    }

    const user = await userModel
      .findByIdAndUpdate(req.user._id, update, { new: true, runValidators: true })
      .select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json({ message: "Profile updated successfully.", user });
  } catch (error) {
    console.error("Update profile error:", error);
    if (error?.code === 11000) {
      return res.status(409).json({ message: "That email address is already associated with another account." });
    }
    return res.status(500).json({ message: "Unable to update your profile right now." });
  }
};

const refreshToken = async (req, res) => {
  try {
    const refreshTokenValue = req.cookies?.refresh_token || req.body?.refreshToken;

    if (!refreshTokenValue) {
      return res.status(401).json({ message: "Please login - no refresh token provided" });
    }

    const native = isNativeClient(req);
    let session = await refreshSessionModel.findOne({
      tokenHash: hashRefreshToken(refreshTokenValue),
    });

    if (!session) {
      const legacyUserId = await getLegacyRefreshUserId(refreshTokenValue);
      if (!legacyUserId) {
        clearAuthCookies(res);
        return res.status(401).json({ message: "Invalid refresh token" });
      }

      const legacyUser = await userModel.findById(legacyUserId).select("-password");
      if (!legacyUser || legacyUser.isBlocked || legacyUser.isDeleted || !isValidUserRole(legacyUser.role)) {
        clearAuthCookies(res);
        return res.status(401).json({ message: "This account is unavailable." });
      }

      const tokens = await issueAuthTokens(legacyUser.id, res, { native });
      await logAuthEvent("legacy_refresh_token_migrated", { userId: legacyUser.id });
      return res.status(200).json({ message: "Access token refreshed.", tokens });
    }

    const now = new Date();
    if (session.revokedAt && session.replacedByHash) {
      await refreshSessionModel.updateMany(
        { userId: session.userId, revokedAt: null, expiresAt: { $gt: now } },
        { $set: { revokedAt: now } },
      );
      clearAuthCookies(res);
      await logAuthEvent("refresh_token_reuse_detected", { userId: String(session.userId) });
      return res.status(401).json({
        code: "REFRESH_TOKEN_REUSED",
        message: "This session was revoked because a refresh token was reused.",
      });
    }

    if (session.revokedAt || session.expiresAt <= now) {
      clearAuthCookies(res);
      return res.status(401).json({ message: "Refresh token expired or revoked." });
    }

    const user = await userModel.findById(session.userId).select("-password");
    if (!user || user.isBlocked || user.isDeleted || !isValidUserRole(user.role)) {
      await refreshSessionModel.updateMany(
        { userId: session.userId, revokedAt: null },
        { $set: { revokedAt: now } },
      );
      clearAuthCookies(res);
      return res.status(401).json({ message: "This account is unavailable." });
    }

    const next = await rotateRefreshSession(session);
    if (!next) {
      session = await refreshSessionModel.findById(session._id);
      if (session?.replacedByHash) {
        await refreshSessionModel.updateMany(
          { userId: session.userId, revokedAt: null, expiresAt: { $gt: now } },
          { $set: { revokedAt: now } },
        );
        clearAuthCookies(res);
        await logAuthEvent("refresh_token_reuse_detected", { userId: String(session.userId) });
        return res.status(401).json({
          code: "REFRESH_TOKEN_REUSED",
          message: "This session was revoked because a refresh token was reused.",
        });
      }

      clearAuthCookies(res);
      return res.status(401).json({ message: "Refresh token expired or revoked." });
    }

    const accessToken = createAccessToken(user.id, next.session._id);
    if (!native) {
      setAuthCookies(res, accessToken, next.token);
    }

    const tokens = {
      accessToken,
      ...(native ? { refreshToken: next.token } : {}),
    };
    await logAuthEvent("refresh_token_rotated", { userId: user.id });

    res.status(200).json({ message: "Access token refreshed.", tokens });
  } catch (error) {
    console.error("Refresh token error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const logoutUser = async (req, res) => {
  const refreshTokenValue = req.cookies?.refresh_token || req.body?.refreshToken;
  clearAuthCookies(res);

  try {
    let userId;
    if (refreshTokenValue) {
      const session = await refreshSessionModel.findOne({
        tokenHash: hashRefreshToken(refreshTokenValue),
      });
      if (session) {
        userId = String(session.userId);
        if (session.replacedByHash) {
          await refreshSessionModel.updateMany(
            { userId: session.userId, revokedAt: null },
            { $set: { revokedAt: new Date() } },
          );
        } else {
          await refreshSessionModel.updateOne(
            { _id: session._id, revokedAt: null },
            { $set: { revokedAt: new Date() } },
          );
        }
      } else {
        userId = await getLegacyRefreshUserId(refreshTokenValue);
      }
    } else {
      const authHeader = req.headers.authorization;
      const accessToken = req.cookies?.access_token ||
        (authHeader ? authHeader.split(" ")[1] || authHeader : null);
      if (accessToken) {
        try {
          const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);
          userId = decoded.id;
          if (decoded.sid) {
            await refreshSessionModel.updateOne(
              { _id: decoded.sid, userId: decoded.id, revokedAt: null },
              { $set: { revokedAt: new Date() } },
            );
          } else {
            await refreshSessionModel.updateMany(
              { userId: decoded.id, revokedAt: null },
              { $set: { revokedAt: new Date() } },
            );
          }
        } catch (error) {
          if (!["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(error.name)) {
            throw error;
          }
        }
      }
    }

    await logAuthEvent("logout", { userId });
    return res.status(200).json({ message: "Logged out successfully." });
  } catch (error) {
    console.error("Logout error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

module.exports = {
  registerUser,
  verifyOtp,
  loginUser,
  verifyLoginOtp,
  requestAdminSensitiveOtp,
  verifyAdminSensitiveOtp,
  resendOtp,
  myProfile,
  updateProfile,
  refreshToken,
  logoutUser,
};
