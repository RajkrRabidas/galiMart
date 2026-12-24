const orderModel = require("../models/order");
const {
  requireAdminPermission,
  requireSensitiveActionOtp,
} = require("./adminPermissions.middleware");

const requireAdminOrderCancellationAuthorization = async (req, res, next) => {
  const order = await orderModel.findById(req.params.orderId).select("paymentMethod paymentStatus");
  if (!order) return res.status(404).json({ message: "Order not found." });

  const needsSensitiveAuthorization = order.paymentMethod === "razorpay" && order.paymentStatus === "paid";
  if (!needsSensitiveAuthorization) return next();

  return requireAdminPermission("sensitive")(req, res, () =>
    requireSensitiveActionOtp(req, res, next),
  );
};

module.exports = { requireAdminOrderCancellationAuthorization };
