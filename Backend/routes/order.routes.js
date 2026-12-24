const express = require("express");
const { isAuth, isSeller } = require("../middlewares/auth.middleware");
const { requireVerifiedShop, requireVerifiedShopForSeller } = require("../middlewares/verifiedShop.middleware");
const {
  createOrder,
  fetchOrderForPayment,
  fetchShopOrders,
  updateOrderStatus,
  retryRiderAssignment,
  getMyOrders,
  fetchSingleOrder,
  assignRiderToOrder,
  getCurrentOrdersForRider,
  updateOrderStatusRider,
  cancelOrder,
  requestOrderReturn,
  withdrawOrderReturn,
  respondToReturnRequest,
} = require("../controllers/order.controller");

const router = express.Router();

router.post("/create", isAuth, createOrder);
router.get("/payment/:id", isAuth, fetchOrderForPayment);
router.get("/my", isAuth, getMyOrders);
router.put("/assign/rider", isAuth, assignRiderToOrder);
router.get("/current/rider", isAuth, getCurrentOrdersForRider);
router.put("/update/status/rider", isAuth, updateOrderStatusRider);
router.get("/shop/:shopId", isAuth, isSeller, requireVerifiedShop, fetchShopOrders);
router.post("/:orderId/cancel", isAuth, requireVerifiedShopForSeller, cancelOrder);
router.post("/:orderId/return", isAuth, requireVerifiedShopForSeller, requestOrderReturn);
router.delete("/:orderId/return", isAuth, requireVerifiedShopForSeller, withdrawOrderReturn);
router.put("/:orderId/return", isAuth, isSeller, requireVerifiedShop, respondToReturnRequest);
router.put("/:orderId", isAuth, isSeller, requireVerifiedShop, updateOrderStatus);
router.post("/:orderId/retry-rider", isAuth, isSeller, requireVerifiedShop, retryRiderAssignment);
router.get("/:id", isAuth, requireVerifiedShopForSeller, fetchSingleOrder);


module.exports = router;
