const { isAllowedOrigin } = require("../config/authOrigins");

const requireTrustedAuthOrigin = (req, res, next) => {
  const origin = req.get("origin");
  const hasAuthCookies = Boolean(req.cookies?.refresh_token || req.cookies?.access_token);

  if ((origin && isAllowedOrigin(origin)) || (!origin && !hasAuthCookies)) {
    return next();
  }

  return res.status(403).json({
    code: "UNTRUSTED_AUTH_ORIGIN",
    message: "This authentication request is not allowed.",
  });
};

module.exports = { requireTrustedAuthOrigin };
