const assert = require("assert");

const makeRes = () => ({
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

(async () => {
  const productPath = require.resolve("../models/shopMenu.model");
  const servicePath = require.resolve("../models/serviceListing.model");
  const activityPath = require.resolve("../models/adminActivity.model");
  const controllerPath = require.resolve("../controllers/adminProducts.controller");
  const originals = [productPath, servicePath, activityPath, controllerPath]
    .map((path) => [path, require.cache[path]]);
  const audit = [];
  let saveCount = 0;
  const listing = {
    _id: "0123456789abcdef01234567",
    name: "Old name",
    category: "Grocery",
    description: "Old description",
    images: ["https://cdn.example/old.jpg"],
    image: "https://cdn.example/old.jpg",
    price: 25,
    stock: 5,
    isAvailable: true,
    isVisible: true,
    shopType: "groceries",
    categoryData: { stockQuantity: 5, mrp: 30, discount: 17 },
    moderationStatus: "approved",
    save: async () => { saveCount += 1; },
  };
  const modelStub = { findById: async (id) => id === listing._id ? listing : null };

  try {
    require.cache[productPath] = { id: productPath, filename: productPath, loaded: true, exports: modelStub };
    require.cache[servicePath] = { id: servicePath, filename: servicePath, loaded: true, exports: { findById: async () => null } };
    require.cache[activityPath] = { id: activityPath, filename: activityPath, loaded: true, exports: { create: async (entry) => audit.push(entry) } };
    delete require.cache[controllerPath];
    const { updateProduct, updateProductPricing } = require("../controllers/adminProducts.controller");

    let response = makeRes();
    await updateProduct({
      params: { productId: listing._id },
      user: { _id: "admin-1" },
      body: { items: [{ price: 1 }], totalAmount: 1 },
    }, response);
    assert.strictEqual(response.statusCode, 400, "transaction/order snapshot fields must never be accepted");
    assert.strictEqual(saveCount, 0);

    response = makeRes();
    await updateProduct({
      params: { productId: listing._id },
      user: { _id: "admin-1" },
      body: { stock: "12" },
    }, response);
    assert.strictEqual(response.statusCode, 400, "stock must be supplied as a validated number");
    assert.strictEqual(saveCount, 0);

    response = makeRes();
    await updateProduct({
      params: { productId: listing._id },
      user: { _id: "admin-1" },
      body: { name: "  Updated item ", stock: 12, isVisible: false, reason: "Catalog correction" },
    }, response);
    assert.strictEqual(response.statusCode, 200);
    assert.strictEqual(listing.name, "Updated item");
    assert.strictEqual(listing.stock, 12);
    assert.strictEqual(listing.categoryData.stockQuantity, 12);
    assert.strictEqual(listing.isVisible, false);
    assert.strictEqual(audit.length, 1);
    assert.deepStrictEqual(audit[0].oldValue, {
      name: "Old name",
      stock: 5,
      categoryDataStockQuantity: 5,
      isVisible: true,
    });
    assert.deepStrictEqual(audit[0].newValue, {
      name: "Updated item",
      stock: 12,
      categoryDataStockQuantity: 12,
      isVisible: false,
    });
    assert.strictEqual(audit[0].reason, "Catalog correction");

    response = makeRes();
    await updateProductPricing({
      params: { productId: listing._id },
      user: { _id: "admin-1" },
      body: { price: 20 },
    }, response);
    assert.strictEqual(response.statusCode, 400, "pricing changes must include a reason");
    assert.strictEqual(listing.price, 25);
    assert.strictEqual(saveCount, 1);

    response = makeRes();
    await updateProductPricing({
      params: { productId: listing._id },
      user: { _id: "admin-1" },
      body: { price: 31, reason: "Incorrect selling price" },
    }, response);
    assert.strictEqual(response.statusCode, 400, "selling price must not exceed MRP");
    assert.strictEqual(listing.price, 25);

    response = makeRes();
    await updateProductPricing({
      params: { productId: listing._id },
      user: { _id: "admin-1" },
      body: { price: 24, discount: 20, reason: "Approved seasonal pricing" },
    }, response);
    assert.strictEqual(response.statusCode, 200);
    assert.strictEqual(listing.price, 24);
    assert.strictEqual(listing.categoryData.discount, 20);
    assert.strictEqual(audit.length, 2);
    assert.strictEqual(audit[1].reason, "Approved seasonal pricing");

    const router = require("../routes/admin.routes");
    const routeFor = (path, method) => router.stack.find((layer) =>
      layer.route?.path === path && layer.route.methods[method],
    ).route.stack.map((layer) => layer.handle);
    const { requireSensitiveActionOtp } = require("../middlewares/adminPermissions.middleware");
    const viewHandlers = routeFor("/products", "get");
    const manageHandlers = routeFor("/products/:productId", "patch");
    const pricingHandlers = routeFor("/products/:productId/pricing", "patch");
    assert.strictEqual(pricingHandlers.includes(requireSensitiveActionOtp), true, "pricing route must require fresh sensitive-action OTP");
    for (const [handlers, level] of [[viewHandlers, "view"], [manageHandlers, "manage"], [pricingHandlers, "sensitive"]]) {
      const permission = handlers[2];
      let nextCalled = false;
      const permissionResponse = makeRes();
      permission({ user: { role: "admin", adminAccessLevel: "view" } }, permissionResponse, () => { nextCalled = true; });
      assert.strictEqual(nextCalled, level === "view", `${level} route must enforce its minimum admin permission`);
    }
    let manageAllowed = false;
    manageHandlers[2]({ user: { role: "admin", adminAccessLevel: "manage" } }, makeRes(), () => { manageAllowed = true; });
    assert.strictEqual(manageAllowed, true, "Manage admins should be allowed to edit product fields");
    let pricingManageAllowed = false;
    pricingHandlers[2]({ user: { role: "admin", adminAccessLevel: "manage" } }, makeRes(), () => { pricingManageAllowed = true; });
    assert.strictEqual(pricingManageAllowed, false, "pricing edits must require Sensitive access");

    console.log("admin product tests passed");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    for (const [path, original] of originals) {
      if (original) require.cache[path] = original;
      else delete require.cache[path];
    }
  }
})();
