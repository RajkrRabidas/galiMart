const assert = require("assert");
const refreshSessionModel = require("../models/refreshSession.model");
const userModel = require("../models/user.model");
const { refreshToken, logoutUser } = require("../controllers/user.controller");
const { requireTrustedAuthOrigin } = require("../middlewares/authOrigin.middleware");
const {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_MS,
  hashRefreshToken,
  issueAuthTokens,
  rotateRefreshSession,
} = require("../config/generateToken");
const jwt = require("jsonwebtoken");

const originalCreate = refreshSessionModel.create;
const originalFindOne = refreshSessionModel.findOne;
const originalFindOneAndUpdate = refreshSessionModel.findOneAndUpdate;
const originalDeleteOne = refreshSessionModel.deleteOne;
const originalUpdateMany = refreshSessionModel.updateMany;
const originalUpdateOne = refreshSessionModel.updateOne;
const originalFindById = userModel.findById;

(async () => {
  try {
    process.env.JWT_SECRET = "auth-session-test-secret";
    process.env.NODE_ENV = "production";

    let createdSession;
    refreshSessionModel.create = async (data) => {
      createdSession = { _id: "session-1", ...data };
      return createdSession;
    };

    const cookieValues = {};
    const response = {
      cookie(name, value, options) {
        cookieValues[name] = { value, options };
      },
    };
    const webTokens = await issueAuthTokens("user-1", response);
    const claims = jwt.verify(webTokens.accessToken, process.env.JWT_SECRET);

    assert.strictEqual(ACCESS_TOKEN_TTL_SECONDS, 15 * 60);
    assert.strictEqual(claims.id, "user-1");
    assert.strictEqual(claims.exp - claims.iat, ACCESS_TOKEN_TTL_SECONDS);
    assert.strictEqual(webTokens.refreshToken, undefined, "Web responses must not expose refresh tokens");
    assert.strictEqual(createdSession.tokenHash, hashRefreshToken(cookieValues.refresh_token.value));
    assert.notStrictEqual(createdSession.tokenHash, cookieValues.refresh_token.value);
    assert.strictEqual(createdSession.expiresAt.getTime() - Date.now() <= REFRESH_TOKEN_TTL_MS, true);
    assert.strictEqual(cookieValues.refresh_token.options.httpOnly, true);
    assert.strictEqual(cookieValues.refresh_token.options.secure, true);
    assert.strictEqual(cookieValues.refresh_token.options.sameSite, "none");

    let nextSession;
    refreshSessionModel.create = async (data) => {
      nextSession = { _id: "session-2", ...data };
      return nextSession;
    };
    let previousUpdate;
    refreshSessionModel.findOneAndUpdate = async (filter, update) => {
      previousUpdate = { filter, update };
      return { _id: "session-1" };
    };

    const rotated = await rotateRefreshSession(createdSession);
    assert.ok(rotated.token, "Rotation creates a new opaque refresh token");
    assert.notStrictEqual(rotated.token, cookieValues.refresh_token.value);
    assert.strictEqual(nextSession.tokenHash, hashRefreshToken(rotated.token));
    assert.strictEqual(previousUpdate.update.$set.replacedByHash, nextSession.tokenHash);

    let deletedOrphan = false;
    refreshSessionModel.create = async (data) => ({ _id: "orphan-session", ...data });
    refreshSessionModel.findOneAndUpdate = async () => null;
    refreshSessionModel.deleteOne = async (filter) => {
      deletedOrphan = filter._id === "orphan-session";
    };
    const raced = await rotateRefreshSession(createdSession);
    assert.strictEqual(raced, null, "A concurrent refresh can only win one rotation");
    assert.strictEqual(deletedOrphan, true, "A losing rotation removes its unused session");

    const activeSession = {
      _id: "active-session",
      userId: "user-1",
      tokenHash: hashRefreshToken("native-refresh-token"),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      revokedAt: null,
      replacedByHash: null,
    };
    let updateManyCalled = false;
    refreshSessionModel.findOne = async () => activeSession;
    refreshSessionModel.create = async (data) => ({ _id: "rotated-session", ...data });
    refreshSessionModel.findOneAndUpdate = async () => activeSession;
    refreshSessionModel.updateMany = async () => {
      updateManyCalled = true;
    };
    userModel.findById = () => ({
      select: async () => ({ id: "user-1", role: "user", isBlocked: false, isDeleted: false }),
    });

    const nativeResponse = makeResponse();
    await refreshToken(makeRequest({
      body: { refreshToken: "native-refresh-token" },
      headers: { "x-client-platform": "capacitor" },
    }), nativeResponse);
    assert.strictEqual(nativeResponse.statusCode, 200);
    assert.ok(nativeResponse.body.tokens.refreshToken, "Capacitor clients receive the rotated token for secure storage");
    assert.strictEqual(nativeResponse.cookies.length, 0, "Capacitor clients do not rely on web cookies");

    const reusedSession = {
      ...activeSession,
      revokedAt: new Date(),
      replacedByHash: hashRefreshToken("next-token"),
    };
    refreshSessionModel.findOne = async () => reusedSession;
    const reusedResponse = makeResponse();
    await refreshToken(makeRequest({
      body: { refreshToken: "native-refresh-token" },
      headers: { "x-client-platform": "capacitor" },
    }), reusedResponse);
    assert.strictEqual(reusedResponse.statusCode, 401);
    assert.strictEqual(reusedResponse.body.code, "REFRESH_TOKEN_REUSED");
    assert.strictEqual(updateManyCalled, true, "Reusing a rotated token revokes active sessions");

    refreshSessionModel.findOne = async () => activeSession;
    let revokedLogoutSession = false;
    refreshSessionModel.updateOne = async () => {
      revokedLogoutSession = true;
    };
    const logoutResponse = makeResponse();
    await logoutUser(makeRequest({
      body: { refreshToken: "native-refresh-token" },
      headers: { "x-client-platform": "capacitor" },
    }), logoutResponse);
    assert.strictEqual(logoutResponse.statusCode, 200);
    assert.strictEqual(revokedLogoutSession, true, "Logout revokes the associated MongoDB session");

    let originNextCalled = false;
    requireTrustedAuthOrigin(
      makeRequest({ headers: {}, origin: "https://galimart.co.in" }),
      makeResponse(),
      () => { originNextCalled = true; },
    );
    assert.strictEqual(originNextCalled, true, "Trusted web origins may refresh cookie sessions");

    const rejectedOriginResponse = makeResponse();
    requireTrustedAuthOrigin(
      makeRequest({ headers: {}, origin: "https://attacker.example", cookies: { refresh_token: "secret" } }),
      rejectedOriginResponse,
      () => assert.fail("Untrusted origins must not reach authentication handlers"),
    );
    assert.strictEqual(rejectedOriginResponse.statusCode, 403);

    console.log("authentication session tests passed");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    refreshSessionModel.create = originalCreate;
    refreshSessionModel.findOne = originalFindOne;
    refreshSessionModel.findOneAndUpdate = originalFindOneAndUpdate;
    refreshSessionModel.deleteOne = originalDeleteOne;
    refreshSessionModel.updateMany = originalUpdateMany;
    refreshSessionModel.updateOne = originalUpdateOne;
    userModel.findById = originalFindById;
  }
})();

function makeRequest({ body = {}, headers = {}, cookies = {}, origin } = {}) {
  return {
    body,
    headers,
    cookies,
    get(name) {
      if (name.toLowerCase() === "origin") return origin;
      return headers[name.toLowerCase()];
    },
  };
}

function makeResponse() {
  return {
    statusCode: 200,
    cookies: [],
    clearedCookies: [],
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    cookie(name, value, options) {
      this.cookies.push({ name, value, options });
    },
    clearCookie(name, options) {
      this.clearedCookies.push({ name, options });
    },
  };
}
