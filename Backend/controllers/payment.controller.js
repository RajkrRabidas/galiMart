const jwt = require("jsonwebtoken");
const { verifyRezorpaySignature } = require("../config/verifyRezorpay");
const { publishPaymentSuccess } = require("../config/payment.producer");
const Order = require("../models/order");
const rezorpayInstance  = require("../config/rezorpay")

const createRazorpayOrder = async (req, res) => {
   try {
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: "Order ID is required",
      });
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (order.paymentMethod !== "razorpay") {
      return res.status(400).json({
        success: false,
        message: "This order is not payable through Razorpay",
      });
    }

    if (order.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cancelled orders cannot be paid",
      });
    }

    if (order.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message: "Order is already paid",
      });
    }

    const razorpayOrder = await rezorpayInstance.orders.create({
      amount: order.totalAmount * 100, // paise
      currency: "INR",
      receipt: `receipt_${order._id}`,
    });

    return res.status(200).json({
      success: true,
      message: "Razorpay order created successfully",
      data: {
        key: process.env.RAZORPAY_KEY_ID,
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
      },
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to create Razorpay order",
    });
  }
};

const verifyRazorpayPayment = async (req, res) => {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    // Keep accepting the old misspelled keys for existing clients.
    rezorpay_order_id = razorpay_order_id,
    rezorpay_payment_id = razorpay_payment_id,
    rezorpay_signature = razorpay_signature,
    orderId,
  } = req.body;

  const order = await Order.findById(orderId);
  if (!order) {
    return res.status(404).json({ message: "Order not found" });
  }
  if (order.paymentMethod !== "razorpay") {
    return res.status(400).json({ message: "This order does not use Razorpay" });
  }
  if (order.status === "cancelled") {
    return res.status(400).json({ message: "This order has been cancelled" });
  }

  const isValid = verifyRezorpaySignature(
    rezorpay_order_id,
    rezorpay_payment_id,
    rezorpay_signature,
  );

  if (!isValid) {
    return res.status(400).json({ message: "payment verification failed" });
  }

  try {
    const publishResult = await publishPaymentSuccess({
      orderId,
      paymentId: rezorpay_payment_id,
      paymentMethod: "razorpay",
    });

    if (!publishResult.success) {
      console.warn("⚠️ Payment event not published to queue:", publishResult.reason);
      // Still continue - payment is verified in DB
    }
  } catch (error) {
    console.error("⚠️ Error publishing payment event:", error.message);
    // Still continue - payment is verified in DB
  }

  res.json({
    success: true,
    message: "payment verified successfully",
    paymentId: rezorpay_payment_id,
    orderId,
  });
};


module.exports = {createRazorpayOrder, verifyRazorpayPayment}