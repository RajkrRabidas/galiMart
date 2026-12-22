const asyncHandler = require("../utils/asyncHandler");
const userDetailsModel = require("../models/userDetails.model");
const cartModel = require("../models/cart.model");
const ShopModel = require("../models/shop.model");
const RiderModel = require("../models/rider.model");
const shopMenuModel = require("../models/shopMenu.model");
const orderModel = require("../models/order");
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
    status: { $nin: ["delivered", "cancelled"] },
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
      status: { $nin: ["delivered", "cancelled"] },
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
};
