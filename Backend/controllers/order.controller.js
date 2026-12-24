const asyncHandler = require("../utils/asyncHandler");
const userDetailsModel = require("../models/userDetails.model");
const userModel = require("../models/user.model");
const cartModel = require("../models/cart.model");
const ShopModel = require("../models/shop.model");
const RiderModel = require("../models/rider.model");
const shopMenuModel = require("../models/shopMenu.model");
const orderModel = require("../models/order");
const orderStatusHistoryModel = require("../models/orderStatusHistory.model");
const adminActivityModel = require("../models/adminActivity.model");
const { publishOrderEvent } = require("../config/payment.producer");
const { emitRealtimeEvent } = require("../services/realtime.service");
const { calculateOrderSettlement, DELIVERY_FEE_RUPEES, PLATFORM_FEE_RUPEES, FREE_DELIVERY_THRESHOLD_RUPEES } = require("../config/settlement");

const createOrder = asyncHandler(async (req, res) => {
  const user = req.user;

  if (!user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const { paymentMethod, addressId } = req.body;

  if (!["razorpay", "cod"].includes(paymentMethod)) {
    return res.status(400).json({ message: "A valid payment method is required" });
  }

  if (!addressId)
    return res.status(400).json({ message: "Address is required" });

  const address = await userDetailsModel.findOne({
    _id: addressId,
    userId: user._id,
  });
  if (!address) return res.status(404).json({ message: "Address not found" });

  const getDistanceKM = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Radius of the earth in km
    const deg2rad = (degrees) => (degrees * Math.PI) / 180;
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(deg2rad(lat1)) *
        Math.cos(deg2rad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return +(R * c).toFixed(2); // Distance in km
  };

  const cartItems = await cartModel
    .find({ userId: user._id })
    .populate("itemId")
    .populate("shopId");
  if (cartItems.length === 0)
    return res.status(400).json({ message: "Cart is empty" });

  const firstCartItem = cartItems[0];

  if (!firstCartItem || !firstCartItem.shopId) {
    return res.status(400).json({ message: "Invaild cart Data" });
  }

  const shop = firstCartItem.shopId;
  if (!shop) return res.status(404).json({ message: "Shop not found" });
  const shopId = shop._id.toString();
  if (cartItems.some((cart) => String(cart.shopId?._id || cart.shopId) !== shopId)) {
    return res.status(400).json({ message: "Your cart contains items from multiple shops" });
  }
  if (!shop.isOpen) return res.status(400).json({ message: "Shop is closed" });
  if (shop.shopType === "medicine") {
    const compliance = shop.medicineCompliance;
    if (
      shop.isVerified !== true ||
      shop.status !== "approved" ||
      compliance?.status !== "verified" ||
      !compliance.licenseExpiry ||
      new Date(compliance.licenseExpiry) <= new Date()
    ) {
      return res.status(403).json({ message: "This pharmacy is not currently verified for medicine orders" });
    }
    if (cartItems.some((cart) => cart.itemId?.status === "draft" || (cart.itemId?.categoryData?.expiryDate && new Date(cart.itemId.categoryData.expiryDate) <= new Date()))) {
      return res.status(400).json({ message: "A draft or expired medicine cannot be ordered" });
    }
    if (cartItems.some((cart) => cart.itemId?.categoryData?.prescriptionRequired === true)) {
      return res.status(400).json({ message: "Prescription verification is required before ordering this medicine" });
    }
  }

  const addressCoordinates = address.location?.coordinates;
  const shopCoordinates = shop.autoLocation?.coordinates;
  const hasCoordinates = (coordinates) =>
    Array.isArray(coordinates) && coordinates.length >= 2 && coordinates.slice(0, 2).every(Number.isFinite);
  const canCalculateDistance = hasCoordinates(addressCoordinates) && hasCoordinates(shopCoordinates);
  // Manually entered delivery addresses do not have coordinates. Keep checkout
  // functional and let riders navigate using the saved formatted address.
  const distance = canCalculateDistance
    ? getDistanceKM(addressCoordinates[1], addressCoordinates[0], shopCoordinates[1], shopCoordinates[0])
    : 0;

  let subTotal = 0;
  const orderItems = [];
  for (const cart of cartItems) {
    const item = cart.itemId;

    if (!item) {
      throw new Error("Invalid cart item");
    }
    if (item.isAvailable === false || item.status === "draft") {
      return res.status(400).json({ message: `${item.name} is no longer available` });
    }

    let selectedVariant = null;
    if (cart.variantId) {
      selectedVariant = item.categoryData?.variants?.find((variant) => String(variant.sku) === String(cart.variantId));
      if (!selectedVariant || selectedVariant.available === false) {
        return res.status(400).json({ message: `${item.name} variant is no longer available` });
      }
      if (Number(selectedVariant.stock) < cart.quantity) {
        return res.status(400).json({ message: `Only ${selectedVariant.stock} of ${item.name} are in stock` });
      }
    } else if (Number.isFinite(item.stock) && item.stock < cart.quantity) {
      return res.status(400).json({ message: `Only ${item.stock} of ${item.name} are in stock` });
    }

    const itemPrice = Number(selectedVariant?.price ?? item.price);
    if (!Number.isFinite(itemPrice) || itemPrice <= 0) {
      return res.status(400).json({ message: `${item.name} has an invalid price` });
    }
    const itemTotal = itemPrice * cart.quantity;
    subTotal += itemTotal;
    orderItems.push({
      itemId: item._id.toString(),
      name: item.name,
      image: item.image,
      price: itemPrice,
      mrp: Number(selectedVariant?.mrp ?? item.categoryData?.mrp ?? item.price),
      sku: selectedVariant?.sku || null,
      variantId: cart.variantId || null,
      variant: selectedVariant ? {
        size: selectedVariant.size,
        colour: selectedVariant.colour,
        sku: selectedVariant.sku,
      } : null,
      productSnapshot: {
        category: item.category,
        shopType: item.shopType || shop.shopType,
        brand: item.categoryData?.brand || item.categoryData?.manufacturer || null,
        categoryData: item.categoryData || {},
      },
      quantity: cart.quantity,
      total: itemTotal,
    });
  }

  const deliveryFee = subTotal > FREE_DELIVERY_THRESHOLD_RUPEES ? 0 : DELIVERY_FEE_RUPEES;
  const platformFee = PLATFORM_FEE_RUPEES;
  const riderAmount = Math.ceil(distance || 0) * 17;
  const settlement = calculateOrderSettlement({
    subtotal: subTotal,
    platformFee,
    deliveryFee,
    riderPayout: riderAmount,
  });
  const totalAmount = settlement.customerPayable;

  const expiresAt = paymentMethod === "razorpay"
    ? new Date(Date.now() + 15 * 60 * 1000)
    : undefined;

  const [longitude, latitude] = canCalculateDistance ? addressCoordinates : [];

  const order = await orderModel.create({
    userId: user._id.toString(),
    shopId,
    shopName: shop.name,
    shopPhone: shop.phone ? String(shop.phone) : null,
    pickupAddress: shop.autoLocation?.formattedAddress || null,
    pickupInstructions: shop.pickupInstructions || null,
    deliveryInstructions: address.deliveryInstructions || address.landmark || null,
    riderId: null,
    items: orderItems,
    subTotal: settlement.subtotal,
    deliveryFee: settlement.deliveryFee,
    platformFee: settlement.platformFee,
    totalAmount,
    customerPayable: settlement.customerPayable,
    sellerCommissionPercent: settlement.sellerCommissionPercent,
    sellerCommissionAmount: settlement.sellerCommissionAmount,
    sellerPayout: settlement.sellerPayout,
    riderPayout: settlement.riderPayout,
    riderIncentive: settlement.riderIncentive,
    platformRevenue: settlement.platformRevenue,
    settlementStatus: settlement.settlementStatus,
    addressId: address._id.toString(),
    deliveryAddress: {
      fullName: address.fullName,
      formattedAddress: address.formattedAddress,
      mobile: address.mobile,
      phoneNumber: address.phoneNumber || `+91${String(address.mobile).slice(-10)}`,
      pinCode: address.pinCode,
      city: address.city,
      state: address.state,
      locality: address.locality,
      buildingName: address.buildingName,
      landmark: address.landmark,
      addressType: address.addressType,
      latitude,
      longitude,
    },
    riderDistance: distance,
    riderAmount,
    paymentMethod,
    paymentStatus: "pending",
    status: "placed",
    ...(expiresAt && { expiresAt }),
  });

  if (paymentMethod === "cod") {
    await cartModel.deleteMany({ userId: user._id });
    emitRealtimeEvent({
      event: "order:new",
      room: `shop:${order.shopId}`,
      payload: { orderId: order._id },
    });
  }

  res.status(201).json({
    message: "Order created successfully",
    orderId: order._id.toString(),
    amount: order.totalAmount,
    paymentMethod: order.paymentMethod,
  });
});

const fetchOrderForPayment = asyncHandler(async (req, res) => {
  const order = await orderModel.findById(req.params.id);
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (order.paymentStatus !== "pending")
    return res.status(400).json({ message: "Order is already paid" });
  if (order.paymentMethod === "cod")
    return res
      .status(400)
      .json({ message: "Cash on delivery does not require online payment" });
  res.json({
    orderId: order._id.toString(),
    amount: order.totalAmount,
    currency: "INR",
  });
});

const fetchShopOrders = asyncHandler(async (req, res) => {
  const user = req.user;

  const { shopId } = req.params;

  if (!user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  if (!shopId) {
    return res.status(400).json({ message: "Shop ID is required" });
  }

  const shop = await ShopModel.findOne({ _id: shopId, ownerId: user._id });
  if (!shop) return res.status(403).json({ message: "You can only view orders for your own shop" });
  const limit = req.query.limit ? parseInt(req.query.limit, 10) : 0;

  const orders = await orderModel
    .find({
      shopId,
      $or: [
        { paymentStatus: "paid" },
        { paymentMethod: "cod", paymentStatus: "pending" },
      ],
    })
    .sort({ createdAt: -1 })
    .limit(limit);

  return res.status(200).json({
    message: "Orders fetched successfully",
    count: orders.length,
    orders,
  });
});

const ALLOWED_STATUSES = ["accepted", "preparing", "ready_for_rider"];
const CANCELLABLE_STATUSES = [
  "placed",
  "accepted",
  "preparing",
  "ready_for_rider",
  "rider_assigned",
];
const RETURN_WINDOW_DAYS = 7;

const CANCEL_REASONS = [
  "Ordered by mistake",
  "Found a better price",
  "Delivery taking too long",
  "Want to change items/address",
  "Item out of stock",
  "Shop closing soon",
  "Other",
];

const RETURN_REASONS = [
  "Damaged or broken item",
  "Wrong item delivered",
  "Missing items",
  "Expired or poor quality",
  "Not as described",
  "Other",
];

const attemptRazorpayRefund = async ({ paymentId, amountRupees, notes }) => {
  if (
    !paymentId ||
    !amountRupees ||
    !process.env.RAZORPAY_KEY_ID ||
    !process.env.RAZORPAY_KEY_SECRET
  ) {
    return { processed: false, refundId: null, reason: "manual_refund_required" };
  }

  try {
    const razorpayInstance = require("../config/rezorpay");
    const refund = await razorpayInstance.payments.refund(paymentId, {
      amount: Math.round(Number(amountRupees) * 100),
      notes,
    });
    return { processed: true, refundId: refund?.id || null };
  } catch (error) {
    console.warn("⚠️ Automatic Razorpay refund failed, queuing manual refund:", error?.message || error);
    return { processed: false, refundId: null, reason: "refund_failed" };
  }
};

const emitOrderEvent = (event, order, extra = {}) => {
  const payload = {
    orderId: order._id,
    status: order.status,
    ...extra,
  };
  emitRealtimeEvent({ event, room: `user:${order.userId}`, payload });
  emitRealtimeEvent({ event, room: `shop:${order.shopId}`, payload });
  if (extra.notifyRiderId) {
    emitRealtimeEvent({ event, room: `rider:${extra.notifyRiderId}`, payload });
  }
};

const getCleanText = (value, maxLength = 300) => {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
};

const isWithinReturnWindow = (order) => {
  const referenceDate = order.deliveredAt || order.updatedAt || order.createdAt;
  if (!referenceDate) return false;
  const elapsedMs = Date.now() - new Date(referenceDate).getTime();
  return elapsedMs <= RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
};

const updateOrderStatus = asyncHandler(async (req, res) => {
  const user = req.user;

  const { orderId } = req.params;
  const { status } = req.body;

  if (!user) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  const order = await orderModel.findById(orderId);

  if (!order) {
    return res.status(404).json({ message: "Order not found" });
  }

  if (order.paymentStatus !== "paid" && order.paymentMethod !== "cod") {
    return res.status(400).json({ message: "Order not completed yet" });
  }

  const shop = await ShopModel.findById(order.shopId);
  if (!shop) {
    return res.status(404).json({ message: "Shop not found" });
  }

  if (shop.ownerId.toString() !== user._id.toString()) {
    return res
      .status(403)
      .json({ message: "you are not allowed to update this order" });
  }

  if (["cancelled", "delivered", "return_requested", "returned"].includes(order.status)) {
    return res.status(400).json({ message: `Order cannot be updated once it is ${order.status.replaceAll("_", " ")}` });
  }

  order.status = status;
  await order.save();

  emitRealtimeEvent({
    event: "order:updated",
    room: `user:${order.userId}`,
    payload: {
      orderId: order._id,
      status: order.status,
    },
  });

  // now assign riders

  if (status === "ready_for_rider") {
    console.log(
      "Publishing Order ready for rider event for order",
      order._id.toString(),
    );

    try {
      const publishResult = await publishOrderEvent("order_ready_for_rider", {
        orderId: order._id.toString(),
        shopId: order.shopId.toString(),
        shopName: order.shopName,
        location: order.deliveryAddress,
      });

      if (publishResult.success) {
        console.log("✅ Event published successfully");
      } else {
        console.warn("⚠️ Event not published to queue:", publishResult.reason);
      }
    } catch (error) {
      console.warn("⚠️ Error publishing rider assignment event:", error.message);
    }
  }

  return res
    .status(200)
    .json({ message: "Order status updated successfully", order });
});

const retryRiderAssignment = asyncHandler(async (req, res) => {
  const user = req.user;
  const { orderId } = req.params;

  if (!user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const order = await orderModel.findById(orderId);
  if (!order) {
    return res.status(404).json({ message: "Order not found" });
  }

  const shop = await ShopModel.findById(order.shopId);
  if (!shop) {
    return res.status(404).json({ message: "Shop not found" });
  }

  if (shop.ownerId.toString() !== user._id.toString()) {
    return res
      .status(403)
      .json({ message: "you are not allowed to retry rider assignment" });
  }

  if (order.status !== "ready_for_rider" || order.riderId) {
    return res.status(400).json({
      message: "Rider assignment cannot be retried for this order",
    });
  }

  try {
    const publishResult = await publishOrderEvent("order_ready_for_rider", {
      orderId: order._id.toString(),
      shopId: order.shopId.toString(),
      shopName: order.shopName,
      location: order.deliveryAddress,
    });

    if (!publishResult.success) {
      console.warn("⚠️ Event not published to queue:", publishResult.reason);
    }
  } catch (error) {
    console.warn("⚠️ Error publishing rider assignment event:", error.message);
  }

  return res.status(200).json({
    message: "Rider assignment retry started",
    success: true,
  });
});

const getMyOrders = asyncHandler(async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const orders = await orderModel
    .find({
      userId: req.user._id.toString(),
      $or: [
        { paymentStatus: "paid" },
        { paymentMethod: "cod", paymentStatus: "pending" },
      ],
    })
    .sort({ createdAt: -1 });

  const itemIds = orders.flatMap((order) =>
    order.items.map((item) => item.itemId).filter(Boolean),
  );
  const menuItems = await shopMenuModel
    .find({ _id: { $in: itemIds } })
    .select("image")
    .lean();
  const imageByItemId = new Map(
    menuItems.map((item) => [item._id.toString(), item.image]),
  );

  const ordersWithImages = orders.map((order) => {
    const orderData = order.toObject();
    orderData.items = orderData.items.map((item) => ({
      ...item,
      image: item.image || imageByItemId.get(item.itemId),
    }));
    return orderData;
  });

  res.json({ orders: ordersWithImages });
});

const fetchSingleOrder = asyncHandler(async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const order = await orderModel.findById({ _id: req.params.id });

  if (!order) {
    return res.status(404).json({ message: "Order not found" });
  }

  if (order.userId !== req.user._id.toString()) {
    return res
      .status(403)
      .json({ message: "You are not authorized to view this order" });
  }

  res.json({ order });
});

const assignRiderToOrder = asyncHandler(async (req, res) => {
  if (req.user?.role !== "rider") return res.status(403).json({ message: "Only delivery partners can accept deliveries" });
  const { orderId } = req.body;
  const rider = await RiderModel.findOne({ userId: req.user._id, isVerified: true, isAvailable: true });
  if (!rider) return res.status(403).json({ message: "Verified, available rider profile required" });
  const orderAvailable = await orderModel.findOne({
    riderId: rider._id.toString(),
    status: { $nin: ["delivered", "cancelled", "return_requested", "returned"] },
  });

  if (orderAvailable) {
    return res.status(400).json({ message: "you already have an order" });
  }
  const reservedRider = await RiderModel.findOneAndUpdate(
    { _id: rider._id, isAvailable: true, isVerified: true },
    { isAvailable: false },
    { returnDocument: "after" },
  );
  if (!reservedRider) return res.status(409).json({ message: "Rider is no longer available" });

  const orderUpdated = await orderModel.findOneAndUpdate(
    {
      _id: orderId,
      riderId: null,
      status: "ready_for_rider",
      $or: [
        { paymentStatus: "paid" },
        { paymentMethod: "cod", paymentStatus: "pending" },
      ],
    },
    {
      riderId: rider._id.toString(),
      riderName: rider.name,
      riderPhone: rider.phoneNumber,
      status: "rider_assigned",
    },
    { returnDocument: "after" },
  );
  if (!orderUpdated) {
    await RiderModel.updateOne({ _id: rider._id }, { isAvailable: true });
    return res.status(409).json({ message: "Order is no longer available for assignment" });
  }

  emitRealtimeEvent({ event: "order:rider_assigned", room: `shop:${orderUpdated.shopId}`, payload: { orderId: orderUpdated._id, status: orderUpdated.status } });
  emitRealtimeEvent({
    event: "order:rider_assigned",
    room: `user:${orderUpdated.userId}`,
    payload: { orderId: orderUpdated._id, status: orderUpdated.status },
  });

  res.json({
    message: "Rider assigned Successfully",
    success: true,
    order: { _id: orderUpdated._id, status: orderUpdated.status, shopName: orderUpdated.shopName },
  });
});

const getCurrentOrdersForRider = asyncHandler(async (req, res) => {
  if (req.user?.role !== "rider") return res.status(403).json({ message: "Only delivery partners can view deliveries" });
  const rider = await RiderModel.findOne({ userId: req.user._id, isVerified: true });
  if (!rider) return res.status(404).json({ message: "Rider profile not found" });

  const orders = await orderModel
    .find({
      riderId: rider._id.toString(),
      status: { $nin: ["delivered", "cancelled", "return_requested", "returned"] },
    })
    .sort({ createdAt: -1 });

  res.json(orders.map((order) => ({
    _id: order._id,
    status: order.status,
    shopName: order.shopName,
    pickupAddress: order.pickupAddress,
    pickupInstructions: order.pickupInstructions,
    deliveryAddress: order.deliveryAddress,
    deliveryInstructions: order.deliveryInstructions,
    items: order.items.map((item) => ({ name: item.name, image: item.image, quantity: item.quantity, variant: item.variant })),
    paymentMethod: order.paymentMethod,
    cashToCollect: order.paymentMethod === "cod" && order.paymentStatus !== "paid" ? order.customerPayable || order.totalAmount : null,
  })));
});

const updateOrderStatusRider = asyncHandler(async (req, res) => {
  if (req.user?.role !== "rider") return res.status(403).json({ message: "Only delivery partners can update deliveries" });
  const rider = await RiderModel.findOne({ userId: req.user._id, isVerified: true });
  if (!rider) return res.status(404).json({ message: "Rider profile not found" });
  const { orderId } = req.body;

  const order = await orderModel.findById(orderId);

  if (!order) {
    return res.status(404).json({ message: "Order not found" });
  }
  if (String(order.riderId) !== String(rider._id)) return res.status(403).json({ message: "You are not assigned to this order" });

  if (order.status === "rider_assigned") {
    order.status = "picked_up";
    await order.save();

    emitRealtimeEvent({
      event: "order:rider_assigned",
      room: `user:${order.userId}`,
      payload: { orderId: order._id, status: order.status },
    });

    emitRealtimeEvent({
      event: "order:rider_assigned",
      room: `shop:${order.shopId}`,
      payload: { orderId: order._id, status: order.status },
    });

    return res.json({ message: "Order status updated successfully", order: { _id: order._id, status: order.status } });
  }

  if (order.status === "picked_up") {
    if (order.paymentMethod === "cod" && req.body?.cashCollected !== true) {
      return res.status(400).json({ message: "Confirm cash collection before completing this COD delivery" });
    }
    order.status = "delivered";
    order.deliveredAt = new Date();
    if (order.paymentMethod === "cod") order.paymentStatus = "paid";
    await order.save();
    await RiderModel.updateOne({ _id: rider._id }, { isAvailable: true });

    emitRealtimeEvent({
      event: "order:rider_assigned",
      room: `user:${order.userId}`,
      payload: { orderId: order._id, status: order.status },
    });

    emitRealtimeEvent({
      event: "order:rider_assigned",
      room: `shop:${order.shopId}`,
      payload: { orderId: order._id, status: order.status },
    });

    return res.json({ message: "Order status updated successfully", order: { _id: order._id, status: order.status } });
  }

  return res
    .status(400)
    .json({ message: "Order cannot be updated in this state" });
});

const cancelOrder = asyncHandler(async (req, res) => {
  let user = req.user;
  if (!user) return res.status(401).json({ message: "Unauthorized" });
  if (user.role === "admin") {
    const currentAdmin = await userModel.findById(user._id || user.id).select("-password");
    if (!currentAdmin || currentAdmin.role !== "admin" || currentAdmin.isBlocked || currentAdmin.isDeleted) {
      return res.status(403).json({ message: "Admin access is no longer active." });
    }
    const accessLevel = currentAdmin.adminAccessLevel || "manage";
    if (currentAdmin.isPlatformOwner !== true && !["manage", "sensitive"].includes(accessLevel)) {
      return res.status(403).json({ message: "Manage permission is required to cancel orders." });
    }
    user = currentAdmin;
    req.user = currentAdmin;
  }

  const { orderId } = req.params;
  const reason = getCleanText(req.body?.reason, 120);
  const note = getCleanText(req.body?.note, 400);

  if (!reason) {
    return res.status(400).json({ message: "Please select a cancellation reason" });
  }

  const order = await orderModel.findById(orderId);
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (
    user.role === "admin" &&
    order.paymentMethod === "razorpay" &&
    order.paymentStatus === "paid" &&
    req.sensitiveOtpVerified !== true
  ) {
    return res.status(403).json({
      code: "SENSITIVE_OTP_REQUIRED",
      message: "A fresh sensitive-action OTP is required before cancelling a paid order.",
    });
  }

  const isOwner = String(order.userId) === String(user._id);
  let cancelledBy = null;

  if (isOwner) {
    cancelledBy = "user";
  } else if (user.role === "seller") {
    const shop = await ShopModel.findOne({ _id: order.shopId, ownerId: user._id });
    if (!shop) return res.status(403).json({ message: "You are not authorized to cancel this order" });
    cancelledBy = "seller";
  } else if (user.role === "admin") {
    cancelledBy = "admin";
  } else {
    return res.status(403).json({ message: "You are not authorized to cancel this order" });
  }

  if (order.status === "cancelled") {
    return res.status(400).json({ message: "Order is already cancelled" });
  }

  if (!CANCELLABLE_STATUSES.includes(order.status)) {
    const message =
      order.status === "picked_up"
        ? "Order is already out for delivery and cannot be cancelled. You can request a return after delivery."
        : order.status === "delivered"
          ? "Delivered orders cannot be cancelled. You can request a return instead."
          : "Order cannot be cancelled in its current state";
    return res.status(400).json({ message });
  }

  const previousRiderId = order.riderId;
  const isPaidOnline = order.paymentMethod === "razorpay" && order.paymentStatus === "paid";
  const refundAmount = isPaidOnline ? Number(order.customerPayable || order.totalAmount || 0) : 0;

  let refundStatus = isPaidOnline && refundAmount > 0 ? "pending" : "not_applicable";
  let refundId = null;
  let settlementStatus = "cancelled";

  const updatedOrder = await orderModel.findOneAndUpdate(
    {
      _id: order._id,
      status: { $in: CANCELLABLE_STATUSES },
    },
    {
      $set: {
        status: "cancelled",
        riderId: null,
        riderName: null,
        riderPhone: null,
        settlementStatus,
        refundAmount,
        refundStatus,
        cancellation: {
          reason,
          note: note || null,
          cancelledBy,
          cancelledAt: new Date(),
        },
      },
      $unset: {
        expiresAt: 1,
      },
    },
    { returnDocument: "after" },
  );

  if (!updatedOrder) {
    return res.status(409).json({
      message: "Order status changed before cancellation completed. Please refresh and try again.",
    });
  }

  let finalOrder = updatedOrder;
  if (isPaidOnline && refundAmount > 0) {
    const refundResult = await attemptRazorpayRefund({
      paymentId: order.paymentId,
      amountRupees: refundAmount,
      notes: { orderId: String(order._id), reason, cancelledBy },
    });
    if (refundResult.processed) {
      refundStatus = "processed";
      refundId = refundResult.refundId;
      settlementStatus = "refunded";
      const refundedOrder = await orderModel.findOneAndUpdate(
        { _id: order._id, status: "cancelled" },
        {
          $set: {
            refundStatus,
            settlementStatus,
            ...(refundId ? { refundId } : {}),
          },
        },
        { returnDocument: "after" },
      );
      if (refundedOrder) finalOrder = refundedOrder;
    }
  }

  if (previousRiderId) {
    await RiderModel.updateOne({ _id: previousRiderId }, { isAvailable: true });
  }

  await orderStatusHistoryModel.create({
    orderId: order._id,
    oldStatus: order.status,
    newStatus: "cancelled",
    changedBy: user._id,
    changedByRole: user.role,
    reason,
  });
  if (cancelledBy === "admin") {
    await adminActivityModel.create({
      adminId: user._id,
      action: "cancel_order",
      entityType: "order",
      entityId: String(order._id),
      reason,
      oldValue: { status: order.status },
      newValue: { status: "cancelled" },
      metadata: { refundAmount, refundStatus, refundId },
    });
  }

  emitOrderEvent("order:cancelled", finalOrder, {
    cancelledBy,
    reason,
    refundStatus,
    refundAmount,
    ...(previousRiderId ? { notifyRiderId: previousRiderId } : {}),
  });

  const message =
    refundStatus === "processed"
      ? "Order cancelled and refund initiated."
      : refundStatus === "pending"
        ? "Order cancelled. Your refund will be processed within 3–5 business days."
        : "Order cancelled successfully.";

  return res.status(200).json({ message, order: finalOrder });
});

const requestOrderReturn = asyncHandler(async (req, res) => {
  const user = req.user;
  if (!user) return res.status(401).json({ message: "Unauthorized" });

  const { orderId } = req.params;
  const reason = getCleanText(req.body?.reason, 120);
  const note = getCleanText(req.body?.note, 400);

  if (!reason) {
    return res.status(400).json({ message: "Please select a reason for return" });
  }

  const order = await orderModel.findById(orderId);
  if (!order) return res.status(404).json({ message: "Order not found" });

  if (String(order.userId) !== String(user._id)) {
    return res.status(403).json({ message: "You are not authorized to return this order" });
  }

  if (order.returnRequest?.status === "requested" || order.status === "return_requested") {
    return res.status(400).json({ message: "A return request is already active for this order" });
  }

  if (order.returnRequest?.status === "approved" || order.status === "returned") {
    return res.status(400).json({ message: "This order has already been returned" });
  }

  if (order.status !== "delivered") {
    return res.status(400).json({ message: "Only delivered orders can be returned" });
  }

  if (!isWithinReturnWindow(order)) {
    return res.status(400).json({
      message: `The ${RETURN_WINDOW_DAYS}-day return window for this order has expired`,
    });
  }

  const refundAmount = Number(order.customerPayable || order.totalAmount || 0);
  const updatedOrder = await orderModel.findOneAndUpdate(
    {
      _id: order._id,
      userId: String(user._id),
      status: "delivered",
    },
    {
      $set: {
        status: "return_requested",
        returnRequest: {
          status: "requested",
          reason,
          note: note || null,
          requestedAt: new Date(),
          resolvedAt: null,
          resolvedBy: null,
          resolutionNote: null,
          refundAmount,
        },
      },
    },
    { returnDocument: "after" },
  );

  if (!updatedOrder) {
    return res.status(409).json({ message: "Unable to submit return request right now. Please refresh." });
  }

  emitOrderEvent("order:return_requested", updatedOrder, { reason });

  return res.status(200).json({
    message: "Return request submitted. The store will review it shortly.",
    order: updatedOrder,
  });
});

const withdrawOrderReturn = asyncHandler(async (req, res) => {
  const user = req.user;
  if (!user) return res.status(401).json({ message: "Unauthorized" });

  const { orderId } = req.params;
  const order = await orderModel.findById(orderId);
  if (!order) return res.status(404).json({ message: "Order not found" });

  if (String(order.userId) !== String(user._id)) {
    return res.status(403).json({ message: "You are not authorized to update this order" });
  }

  if (order.status !== "return_requested" || order.returnRequest?.status !== "requested") {
    return res.status(400).json({ message: "No active return request to withdraw" });
  }

  const updatedOrder = await orderModel.findOneAndUpdate(
    { _id: order._id, userId: String(user._id), status: "return_requested" },
    {
      $set: {
        status: "delivered",
        "returnRequest.status": "none",
        "returnRequest.reason": null,
        "returnRequest.note": null,
        "returnRequest.requestedAt": null,
        "returnRequest.refundAmount": 0,
      },
    },
    { returnDocument: "after" },
  );

  if (!updatedOrder) {
    return res.status(409).json({ message: "Return request status has already changed." });
  }

  emitOrderEvent("order:return_updated", updatedOrder, { returnStatus: "none" });

  return res.status(200).json({
    message: "Return request withdrawn.",
    order: updatedOrder,
  });
});

const respondToReturnRequest = asyncHandler(async (req, res) => {
  const user = req.user;
  if (!user) return res.status(401).json({ message: "Unauthorized" });

  const { orderId } = req.params;
  const { action } = req.body || {};
  const resolutionNote = getCleanText(req.body?.note, 400);

  if (!["approve", "reject"].includes(action)) {
    return res.status(400).json({ message: "Action must be either approve or reject" });
  }

  const order = await orderModel.findById(orderId);
  if (!order) return res.status(404).json({ message: "Order not found" });

  const shop = await ShopModel.findOne({ _id: order.shopId, ownerId: user._id });
  if (!shop) {
    return res.status(403).json({ message: "You are not authorized to manage returns for this order" });
  }

  if (order.status !== "return_requested" || order.returnRequest?.status !== "requested") {
    return res.status(400).json({ message: "This order does not have a pending return request" });
  }

  if (action === "reject") {
    const updatedOrder = await orderModel.findOneAndUpdate(
      { _id: order._id, status: "return_requested" },
      {
        $set: {
          status: "delivered",
          "returnRequest.status": "rejected",
          "returnRequest.resolvedAt": new Date(),
          "returnRequest.resolvedBy": String(user._id),
          "returnRequest.resolutionNote": resolutionNote || null,
        },
      },
      { returnDocument: "after" },
    );

    if (!updatedOrder) {
      return res.status(409).json({ message: "Return request was already processed." });
    }

    emitOrderEvent("order:return_updated", updatedOrder, { returnStatus: "rejected" });
    return res.status(200).json({
      message: "Return request declined.",
      order: updatedOrder,
    });
  }

  const refundAmount = Number(
    order.returnRequest?.refundAmount || order.customerPayable || order.totalAmount || 0,
  );
  const isPaidOnline = order.paymentMethod === "razorpay" && order.paymentStatus === "paid";

  let refundStatus = "pending";
  let refundId = null;

  const updatedOrder = await orderModel.findOneAndUpdate(
    { _id: order._id, status: "return_requested" },
    {
      $set: {
        status: "returned",
        settlementStatus: "refunded",
        refundAmount,
        refundStatus,
        "returnRequest.status": "approved",
        "returnRequest.resolvedAt": new Date(),
        "returnRequest.resolvedBy": String(user._id),
        "returnRequest.resolutionNote": resolutionNote || null,
        "returnRequest.refundAmount": refundAmount,
      },
    },
    { returnDocument: "after" },
  );

  if (!updatedOrder) {
    return res.status(409).json({ message: "Return request was already processed." });
  }

  let finalOrder = updatedOrder;
  if (isPaidOnline && refundAmount > 0) {
    const refundResult = await attemptRazorpayRefund({
      paymentId: order.paymentId,
      amountRupees: refundAmount,
      notes: { orderId: String(order._id), reason: order.returnRequest?.reason || "return" },
    });
    if (refundResult.processed) {
      refundStatus = "processed";
      refundId = refundResult.refundId;
      const refundedOrder = await orderModel.findOneAndUpdate(
        { _id: order._id, status: "returned" },
        {
          $set: {
            refundStatus,
            ...(refundId ? { refundId } : {}),
          },
        },
        { returnDocument: "after" },
      );
      if (refundedOrder) finalOrder = refundedOrder;
    }
  }

  emitOrderEvent("order:return_updated", finalOrder, {
    returnStatus: "approved",
    refundStatus,
    refundAmount,
  });

  const message =
    refundStatus === "processed"
      ? "Return approved and refund initiated."
      : "Return approved. Refund is marked pending for payout.";

  return res.status(200).json({ message, order: finalOrder });
});

module.exports = {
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
  CANCEL_REASONS,
  RETURN_REASONS,
  CANCELLABLE_STATUSES,
  RETURN_WINDOW_DAYS,
};
