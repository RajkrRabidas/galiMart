const express = require("express");
const { isAuth, isSeller } = require("../middlewares/auth.middleware");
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
router.get("/shop/:shopId", isAuth, isSeller, fetchShopOrders);
router.post("/:orderId/cancel", isAuth, cancelOrder);
router.post("/:orderId/return", isAuth, requestOrderReturn);
router.delete("/:orderId/return", isAuth, withdrawOrderReturn);
router.put("/:orderId/return", isAuth, isSeller, respondToReturnRequest);
router.put("/:orderId", isAuth, isSeller, updateOrderStatus);
router.post("/:orderId/retry-rider", isAuth, isSeller, retryRiderAssignment);
router.get("/:id", isAuth, fetchSingleOrder);


module.exports = router;
