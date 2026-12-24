const express = require("express");
const {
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
} = require("../controllers/user.controller");
const {isAuth, isAdmin} = require("../middlewares/auth.middleware");
const { requireAdminPermission } = require("../middlewares/adminPermissions.middleware");
const allowRoles = require("../middlewares/role.middleware");
const { requireTrustedAuthOrigin } = require("../middlewares/authOrigin.middleware");
const ROLES = require("../constants/roles");

const router = express.Router();

router.post("/register", registerUser);
router.post("/verify-register-otp", verifyOtp);
router.post("/login", loginUser);
router.post("/verify-login-otp", verifyLoginOtp);
router.post(
  "/admin/sensitive-actions/request-otp",
  isAuth,
  isAdmin,
  requireAdminPermission("sensitive"),
  requestAdminSensitiveOtp,
);
router.post(
  "/admin/sensitive-actions/verify-otp",
  isAuth,
  isAdmin,
  requireAdminPermission("sensitive"),
  verifyAdminSensitiveOtp,
);
router.post("/resend-otp", resendOtp);
router.post("/refresh", requireTrustedAuthOrigin, refreshToken);
router.post("/refresh-token", requireTrustedAuthOrigin, refreshToken);
router.post("/logout", requireTrustedAuthOrigin, logoutUser);
router.get("/me", isAuth, myProfile);
router.patch("/complete-profile", isAuth, updateProfile);

router.get(
  "/admin-only",
  isAuth,
  allowRoles(ROLES.ADMIN),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Admin access granted",
      user: req.user,
    });
  },
);

module.exports = router;