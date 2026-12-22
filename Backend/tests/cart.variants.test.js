const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const backend = path.resolve(__dirname, "..");
const paths = {
  controller: path.join(backend, "controllers/cart.controller.js"),
  cart: path.join(backend, "models/cart.model.js"),
  shop: path.join(backend, "models/shop.model.js"),
  menu: path.join(backend, "models/shopMenu.model.js"),
};
const previous = Object.fromEntries(Object.entries(paths).map(([key, filename]) => [key, require.cache[filename]]));
let product;
let cart;
let cartUpdate;

const mockModule = (filename, exports) => {
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
};
mockModule(paths.cart, {
  findOne: (filter) => filter.itemId
    ? { ...cart, itemId: cart.itemId || product, populate() { return Promise.resolve(this); } }
    : null,
  findOneAndUpdate: async (filter, update) => {
    cartUpdate = { filter, update };
    if (filter.quantity && cart.quantity >= filter.quantity.$lt) return null;
    return cart;
  },
});
mockModule(paths.shop, {
  findOne: async () => ({ _id: "64a000000000000000000001" }),
});
mockModule(paths.menu, {
  findOne: async () => product,
});
delete require.cache[paths.controller];
const { addToCart, incrementCartItem } = require(paths.controller);

const response = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});
const callHandler = (handler, request) => new Promise((resolve, reject) => {
  const res = response();
  res.json = (body) => {
    res.body = body;
    resolve(res);
    return res;
  };
  handler(request, res, reject);
});

const setup = () => {
  product = {
    _id: "64a000000000000000000002",
    price: 500,
    isAvailable: true,
    categoryData: {
      variants: [{ sku: "TS-M-BL", size: "M", colour: "Blue", price: 425, mrp: 600, stock: 2 }],
    },
  };
  cart = { _id: "cart-1", quantity: 1 };
  cartUpdate = null;
};

test("cart identity and pricing snapshot use the selected variant", async () => {
  setup();
  const res = await callHandler(addToCart, {
    user: { _id: "64a000000000000000000003" },
    body: {
      shopId: "64a000000000000000000001",
      itemId: "64a000000000000000000002",
      variantId: "TS-M-BL",
    },
  });

  assert.equal(res.statusCode, 200);
  assert.equal(cartUpdate.filter.variantId, "TS-M-BL");
  assert.equal(cartUpdate.update.$set.variantSnapshot.price, 425);
  assert.equal(cartUpdate.update.$set.variantSnapshot.sku, "TS-M-BL");
});

test("cart rejects a variant after available stock is reached", async () => {
  setup();
  cart.quantity = 2;
  const res = await callHandler(addToCart, {
    user: { _id: "64a000000000000000000003" },
    body: {
      shopId: "64a000000000000000000001",
      itemId: "64a000000000000000000002",
      variantId: "TS-M-BL",
    },
  });

  assert.equal(res.statusCode, 400);
  assert.ok(cartUpdate);
  assert.equal(cartUpdate.filter.quantity.$lt, 2);
});

test("cart quantity increment checks current variant stock", async () => {
  setup();
  cart = {
    quantity: 2,
    itemId: product,
    populate() { return Promise.resolve(this); },
  };
  const res = await callHandler(incrementCartItem, {
    user: { _id: "64a000000000000000000003" },
    body: { itemId: "64a000000000000000000002", variantId: "TS-M-BL" },
  });

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /stock/i);
});

test.after(() => {
  delete require.cache[paths.controller];
  for (const [key, filename] of Object.entries(paths)) {
    if (previous[key]) require.cache[filename] = previous[key];
    else delete require.cache[filename];
  }
});
