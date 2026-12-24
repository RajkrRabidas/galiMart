const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { redisClient } = require("../services/redis");
const refreshSessionModel = require("../models/refreshSession.model");

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const getCookieOptions = () => {
  const sameSite = process.env.AUTH_COOKIE_SAME_SITE ||
    (process.env.NODE_ENV === "production" ? "none" : "lax");
  const secure = process.env.NODE_ENV === "production" || sameSite === "none";
  return {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
    ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
  };
};

const hashRefreshToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const createRefreshSession = async (userId) => {
  const token = crypto.randomBytes(48).toString("base64url");
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
  const session = await refreshSessionModel.create({
    userId,
    tokenHash: hashRefreshToken(token),
    expiresAt,
  });
  return { token, session };
};

const createAccessToken = (userId, sessionId) =>
  jwt.sign({ id: String(userId), sid: String(sessionId) }, process.env.JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });

const setAuthCookies = (res, accessToken, refreshToken) => {
  const cookieOptions = getCookieOptions();
  res.cookie("access_token", accessToken, {
    ...cookieOptions,
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
  });
  res.cookie("refresh_token", refreshToken, {
    ...cookieOptions,
    maxAge: REFRESH_TOKEN_TTL_MS,
  });
};

const clearAuthCookies = (res) => {
  const cookieOptions = getCookieOptions();
  res.clearCookie("access_token", cookieOptions);
  res.clearCookie("refresh_token", cookieOptions);
};

const issueAuthTokens = async (userId, res, { native = false } = {}) => {
  const { token: refreshToken, session } = await createRefreshSession(userId);
  const accessToken = createAccessToken(userId, session._id);

  if (!native) {
    setAuthCookies(res, accessToken, refreshToken);
  }

  return {
    accessToken,
    ...(native ? { refreshToken } : {}),
  };
};

const rotateRefreshSession = async (session) => {
  const next = await createRefreshSession(session.userId);
  const now = new Date();
  const previous = await refreshSessionModel.findOneAndUpdate(
    {
      _id: session._id,
      tokenHash: session.tokenHash,
      revokedAt: null,
      expiresAt: { $gt: now },
    },
    {
      $set: {
        revokedAt: now,
        replacedByHash: hashRefreshToken(next.token),
      },
    },
    { new: true },
  );

  if (!previous) {
    await refreshSessionModel.deleteOne({ _id: next.session._id });
    return null;
  }

  return next;
};

const getLegacyRefreshUserId = async (token) => {
  const refreshSecret = process.env.REFRESH_SECRET || process.env.REFRESH_SECERET;
  if (!refreshSecret) return null;

  let decoded;
  try {
    decoded = jwt.verify(token, refreshSecret);
  } catch (error) {
    if (["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(error.name)) {
      return null;
    }
    throw error;
  }

  const storedToken = await redisClient.get(`refresh_token:${decoded.id}`);
  if (storedToken !== token) return null;
  await redisClient.del(`refresh_token:${decoded.id}`);
  return decoded.id;
};

module.exports = {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_MS,
  createAccessToken,
  createRefreshSession,
  getLegacyRefreshUserId,
  hashRefreshToken,
  issueAuthTokens,
  rotateRefreshSession,
  clearAuthCookies,
  setAuthCookies,
};
