const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const backendPath = path.resolve(__dirname, "..");
const orderControllerPath = path.join(backendPath, "controllers/order.controller.js");
const modulePaths = {
  address: path.join(backendPath, "models/userDetails.model.js"),
  cart: path.join(backendPath, "models/cart.model.js"),
  shop: path.join(backendPath, "models/shop.model.js"),
  menu: path.join(backendPath, "models/shopMenu.model.js"),
  order: path.join(backendPath, "models/order.js"),
  orderHistory: path.join(backendPath, "models/orderStatusHistory.model.js"),
  adminActivity: path.join(backendPath, "models/adminActivity.model.js"),
  rider: path.join(backendPath, "models/rider.model.js"),
  producer: path.join(backendPath, "config/payment.producer.js"),
  realtime: path.join(backendPath, "services/realtime.service.js"),
};

const previousModules = Object.fromEntries(
  Object.entries(modulePaths).map(([key, filename]) => [key, require.cache[filename]]),
);
const previousOrderController = require.cache[orderControllerPath];

const mockModule = (filename, exports) => {
  require.cache[filename] = {
    id: filename,
    filename,
    loaded: true,
    exports,
  };
};

const makeResponse = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});

const callWrappedHandler = (handler, req) => new Promise((resolve, reject) => {
  const res = makeResponse();
  res.json = (body) => {
    res.body = body;
    resolve(res);
    return res;
  };
  handler(req, res, reject);
});

const applyMongoUpdate = (doc, update = {}) => {
  const next = { ...doc };
  if (update.$set) {
    for (const [key, value] of Object.entries(update.$set)) {
      if (key.includes(".")) {
        const [parent, child] = key.split(".");
        next[parent] = { ...(next[parent] || {}), [child]: value };
      } else {
        next[key] = value;
      }
    }
  }
  if (update.$unset) {
    for (const key of Object.keys(update.$unset)) {
      delete next[key];
    }
  }
  return next;
};

const setup = (initialOrder) => {
  let order = initialOrder ? { ...initialOrder } : null;
  const riderUpdates = [];
  const emittedEvents = [];

  mockModule(modulePaths.address, { findOne: async () => null });
  mockModule(modulePaths.cart, { find: async () => [], deleteMany: async () => ({}) });
  mockModule(modulePaths.menu, { find: async () => [] });
  mockModule(modulePaths.shop, {
    findById: async (id) => (id === "shop-1" ? { _id: "shop-1", ownerId: "seller-1" } : null),
    findOne: async (filter) =>
      filter._id === "shop-1" && filter.ownerId === "seller-1"
        ? { _id: "shop-1", ownerId: "seller-1" }
        : null,
  });
  mockModule(modulePaths.rider, {
    updateOne: async (filter, update) => {
      riderUpdates.push({ filter, update });
      return { modifiedCount: 1 };
    },
  });
  mockModule(modulePaths.producer, { publishOrderEvent: async () => ({ success: true }) });
  mockModule(modulePaths.realtime, {
    emitRealtimeEvent: (event) => emittedEvents.push(event),
  });
  mockModule(modulePaths.order, {
    findById: async (id) => (order && String(order._id) === String(id) ? { ...order } : null),
    findOneAndUpdate: async (filter, update) => {
      if (!order || String(order._id) !== String(filter._id)) return null;
      if (filter.userId && String(order.userId) !== String(filter.userId)) return null;
      if (typeof filter.status === "string" && order.status !== filter.status) return null;
      if (filter.status?.$in && !filter.status.$in.includes(order.status)) return null;
      order = applyMongoUpdate(order, update);
      return { ...order };
    },
  });
  mockModule(modulePaths.orderHistory, { create: async () => ({}) });
  mockModule(modulePaths.adminActivity, { create: async () => ({}) });

  delete require.cache[orderControllerPath];
  const controller = require(orderControllerPath);
  return { controller, getOrder: () => order, riderUpdates, emittedEvents };
};

test.after(() => {
  for (const [key, filename] of Object.entries(modulePaths)) {
    if (previousModules[key]) {
      require.cache[filename] = previousModules[key];
    } else {
      delete require.cache[filename];
    }
  }
  if (previousOrderController) {
    require.cache[orderControllerPath] = previousOrderController;
  } else {
    delete require.cache[orderControllerPath];
  }
});

test("customer cancels an unpaid COD order without refund", async () => {
  const { controller, getOrder, riderUpdates, emittedEvents } = setup({
    _id: "order-cod-1",
    userId: "user-1",
    shopId: "shop-1",
    status: "placed",
    paymentMethod: "cod",
    paymentStatus: "pending",
    totalAmount: 240,
    customerPayable: 240,
    riderId: null,
  });

  const res = await callWrappedHandler(controller.cancelOrder, {
    user: { _id: "user-1", role: "user" },
    params: { orderId: "order-cod-1" },
    body: { reason: "Ordered by mistake", note: "Will reorder later" },
  });

  assert.equal(res.statusCode, 200);
  assert.equal(getOrder().status, "cancelled");
  assert.equal(getOrder().refundStatus, "not_applicable");
  assert.equal(getOrder().refundAmount, 0);
  assert.equal(getOrder().settlementStatus, "cancelled");
  assert.equal(getOrder().cancellation.cancelledBy, "user");
  assert.equal(getOrder().cancellation.reason, "Ordered by mistake");
  assert.equal(riderUpdates.length, 0);
  assert.ok(emittedEvents.some((e) => e.event === "order:cancelled" && e.room === "shop:shop-1"));
});

test("cancelling a paid order with an assigned rider frees the rider and queues refund", async () => {
  const { controller, getOrder, riderUpdates, emittedEvents } = setup({
    _id: "order-rzp-1",
    userId: "user-1",
    shopId: "shop-1",
    status: "rider_assigned",
    paymentMethod: "razorpay",
    paymentStatus: "paid",
    paymentId: null,
    totalAmount: 450,
    customerPayable: 450,
    riderId: "rider-9",
  });

  const res = await callWrappedHandler(controller.cancelOrder, {
    user: { _id: "user-1", role: "user" },
    params: { orderId: "order-rzp-1" },
    body: { reason: "Delivery taking too long" },
  });

  assert.equal(res.statusCode, 200);
  assert.equal(getOrder().status, "cancelled");
  assert.equal(getOrder().riderId, null);
  assert.equal(getOrder().refundStatus, "pending");
  assert.equal(getOrder().refundAmount, 450);
  assert.equal(riderUpdates.length, 1);
  assert.deepEqual(riderUpdates[0], {
    filter: { _id: "rider-9" },
    update: { isAvailable: true },
  });
  assert.ok(emittedEvents.some((e) => e.event === "order:cancelled" && e.room === "rider:rider-9"));
});

test("picked up orders cannot be cancelled", async () => {
  const { controller } = setup({
    _id: "order-picked-1",
    userId: "user-1",
    shopId: "shop-1",
    status: "picked_up",
    paymentMethod: "cod",
    paymentStatus: "pending",
  });

  const res = await callWrappedHandler(controller.cancelOrder, {
    user: { _id: "user-1", role: "user" },
    params: { orderId: "order-picked-1" },
    body: { reason: "Ordered by mistake" },
  });

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /out for delivery/i);
});

test("unauthorized user cannot cancel another user's order", async () => {
  const { controller } = setup({
    _id: "order-auth-1",
    userId: "user-1",
    shopId: "shop-1",
    status: "placed",
    paymentMethod: "cod",
    paymentStatus: "pending",
  });

  const res = await callWrappedHandler(controller.cancelOrder, {
    user: { _id: "user-other", role: "user" },
    params: { orderId: "order-auth-1" },
    body: { reason: "Ordered by mistake" },
  });

  assert.equal(res.statusCode, 403);
});

test("customer can request and withdraw a return within the 7-day window", async () => {
  const { controller, getOrder, emittedEvents } = setup({
    _id: "order-ret-1",
    userId: "user-1",
    shopId: "shop-1",
    status: "delivered",
    deliveredAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    paymentMethod: "razorpay",
    paymentStatus: "paid",
    totalAmount: 300,
    customerPayable: 300,
    returnRequest: { status: "none" },
  });

  const requestRes = await callWrappedHandler(controller.requestOrderReturn, {
    user: { _id: "user-1", role: "user" },
    params: { orderId: "order-ret-1" },
    body: { reason: "Damaged or broken item", note: "Box was torn" },
  });

  assert.equal(requestRes.statusCode, 200);
  assert.equal(getOrder().status, "return_requested");
  assert.equal(getOrder().returnRequest.status, "requested");
  assert.equal(getOrder().returnRequest.refundAmount, 300);
  assert.ok(emittedEvents.some((e) => e.event === "order:return_requested"));

  const withdrawRes = await callWrappedHandler(controller.withdrawOrderReturn, {
    user: { _id: "user-1", role: "user" },
    params: { orderId: "order-ret-1" },
  });

  assert.equal(withdrawRes.statusCode, 200);
  assert.equal(getOrder().status, "delivered");
  assert.equal(getOrder().returnRequest.status, "none");
});

test("return request is rejected after 7-day window expires", async () => {
  const { controller } = setup({
    _id: "order-expired-1",
    userId: "user-1",
    shopId: "shop-1",
    status: "delivered",
    deliveredAt: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000),
    paymentMethod: "cod",
    paymentStatus: "paid",
    totalAmount: 180,
    returnRequest: { status: "none" },
  });

  const res = await callWrappedHandler(controller.requestOrderReturn, {
    user: { _id: "user-1", role: "user" },
    params: { orderId: "order-expired-1" },
    body: { reason: "Wrong item delivered" },
  });

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /7-day return window/i);
});

test("seller can approve or reject return requests and non-owner sellers are blocked", async () => {
  const { controller, getOrder } = setup({
    _id: "order-seller-ret-1",
    userId: "user-1",
    shopId: "shop-1",
    status: "return_requested",
    paymentMethod: "razorpay",
    paymentStatus: "paid",
    paymentId: null,
    totalAmount: 520,
    customerPayable: 520,
    returnRequest: {
      status: "requested",
      reason: "Wrong item delivered",
      refundAmount: 520,
    },
  });

  const forbiddenRes = await callWrappedHandler(controller.respondToReturnRequest, {
    user: { _id: "seller-other", role: "seller" },
    params: { orderId: "order-seller-ret-1" },
    body: { action: "approve" },
  });
  assert.equal(forbiddenRes.statusCode, 403);

  const approveRes = await callWrappedHandler(controller.respondToReturnRequest, {
    user: { _id: "seller-1", role: "seller" },
    params: { orderId: "order-seller-ret-1" },
    body: { action: "approve", note: "Pickup scheduled today" },
  });
  assert.equal(approveRes.statusCode, 200);
  assert.equal(getOrder().status, "returned");
  assert.equal(getOrder().settlementStatus, "refunded");
  assert.equal(getOrder().refundStatus, "pending");
  assert.equal(getOrder().returnRequest.status, "approved");

  const rejectSetup = setup({
    _id: "order-seller-ret-2",
    userId: "user-1",
    shopId: "shop-1",
    status: "return_requested",
    paymentMethod: "cod",
    paymentStatus: "paid",
    totalAmount: 220,
    returnRequest: { status: "requested", reason: "Not as described", refundAmount: 220 },
  });
  const rejectRes = await callWrappedHandler(rejectSetup.controller.respondToReturnRequest, {
    user: { _id: "seller-1", role: "seller" },
    params: { orderId: "order-seller-ret-2" },
    body: { action: "reject", note: "Item was sealed and correct" },
  });
  assert.equal(rejectRes.statusCode, 200);
  assert.equal(rejectSetup.getOrder().status, "delivered");
  assert.equal(rejectSetup.getOrder().returnRequest.status, "rejected");
  assert.equal(rejectSetup.getOrder().returnRequest.resolutionNote, "Item was sealed and correct");
});
