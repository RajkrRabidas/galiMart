const assert = require("assert");
const jwt = require("jsonwebtoken");
const userModel = require("../models/user.model");

process.env.JWT_SECRET = "test-admin-permissions-secret";

const {
  requireAdminPermission,
  requirePlatformOwner,
  requireSensitiveActionOtp,
} = require("../middlewares/adminPermissions.middleware");

const makeResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

const makeRequest = (user, token = "") => ({
  user,
  get(name) {
    return name === "x-admin-sensitive-token" ? token : undefined;
  },
});

(async () => {
  try {
    const manage = requireAdminPermission("manage");
    const legacyAdmin = new userModel({ phone: "9876543210", role: "admin" });
    assert.strictEqual(legacyAdmin.adminAccessLevel, "manage", "new admin accounts should default to Manage");
    let nextCalled = false;
    await manage(makeRequest({ role: "admin" }), makeResponse(), () => { nextCalled = true; });
    assert.strictEqual(nextCalled, true, "legacy admins should retain Manage access");

    nextCalled = false;
    const viewResponse = makeResponse();
    manage(makeRequest({ role: "admin", adminAccessLevel: "view" }), viewResponse, () => { nextCalled = true; });
    assert.strictEqual(viewResponse.statusCode, 403, "View-only admins must not manage records");
    assert.strictEqual(nextCalled, false, "denied management requests must not continue");

    nextCalled = false;
    requirePlatformOwner(makeRequest({ role: "admin", isPlatformOwner: false }), viewResponse, () => { nextCalled = true; });
    assert.strictEqual(viewResponse.statusCode, 403, "only the provisioned owner can manage admin tiers");
    requirePlatformOwner(makeRequest({ role: "admin", isPlatformOwner: true }), makeResponse(), () => { nextCalled = true; });
    assert.strictEqual(nextCalled, true, "the provisioned owner should pass owner authorization");

    const token = jwt.sign(
      { scope: "admin_sensitive", jti: "permission-test-one-time-token" },
      process.env.JWT_SECRET,
      { subject: "admin-123", expiresIn: "5m" },
    );
    const otpRequest = makeRequest({ _id: "admin-123", role: "admin" }, token);
    const otpResponse = makeResponse();
    let otpNextCalled = false;
    await requireSensitiveActionOtp(otpRequest, otpResponse, () => { otpNextCalled = true; });
    assert.strictEqual(otpNextCalled, true, "valid fresh authorization should pass");
    assert.strictEqual(otpRequest.sensitiveOtpVerified, true, "successful authorization should be marked on the request");

    otpNextCalled = false;
    const replayResponse = makeResponse();
    await requireSensitiveActionOtp(otpRequest, replayResponse, () => { otpNextCalled = true; });
    assert.strictEqual(replayResponse.statusCode, 403, "a sensitive-action token must not be replayable");
    assert.strictEqual(replayResponse.body.code, "SENSITIVE_OTP_USED");
    assert.strictEqual(otpNextCalled, false);

    const wrongUserToken = jwt.sign(
      { scope: "admin_sensitive", jti: "permission-test-wrong-user" },
      process.env.JWT_SECRET,
      { subject: "other-admin", expiresIn: "5m" },
    );
    const wrongUserResponse = makeResponse();
    await requireSensitiveActionOtp(makeRequest({ _id: "admin-123" }, wrongUserToken), wrongUserResponse, () => {});
    assert.strictEqual(wrongUserResponse.statusCode, 403, "sensitive authorization must be bound to the admin account");

    console.log("admin permission tests passed");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
})();
