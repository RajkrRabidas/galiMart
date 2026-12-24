const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const shopPath = path.resolve(__dirname, "../models/shop.model.js");
const middlewarePath = path.resolve(__dirname, "../middlewares/verifiedShop.middleware.js");
const previousShop = require.cache[shopPath];
const previousMiddleware = require.cache[middlewarePath];
let shopResult;
const shopQueries = [];

require.cache[shopPath] = {
  id: shopPath,
  filename: shopPath,
  loaded: true,
  exports: {
    findOne(filter) {
      shopQueries.push(filter);
      return {
        select: async () => shopResult,
      };
    },
  },
};
delete require.cache[middlewarePath];
const { requireVerifiedShop, requireVerifiedShopForSeller } = require(middlewarePath);

const response = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("pending shops are blocked from seller features", async () => {
  shopResult = { isVerified: false, status: "pending" };
  const res = response();
  let nextCalled = false;

  await requireVerifiedShop({ user: { _id: "seller-a" } }, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.code, "SHOP_VERIFICATION_REQUIRED");
  assert.equal(nextCalled, false);
  assert.deepEqual(shopQueries.at(-1), { ownerId: "seller-a" });
});

test("approved and verified shops can use seller features", async () => {
  shopResult = { isVerified: true, status: "approved" };
  const res = response();
  let nextCalled = false;

  await requireVerifiedShop({ user: { _id: "seller-a" } }, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
});

test("missing shops cannot use seller features", async () => {
  shopResult = null;
  const res = response();
  let nextCalled = false;

  await requireVerifiedShop({ user: { _id: "seller-a" } }, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 404);
  assert.equal(nextCalled, false);
});

test("shared order actions do not gate customer requests", async () => {
  const res = response();
  let nextCalled = false;
  const queryCount = shopQueries.length;

  await requireVerifiedShopForSeller({ user: { _id: "customer-a", role: "user" } }, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(shopQueries.length, queryCount);
});

test.after(() => {
  delete require.cache[middlewarePath];
  if (previousMiddleware) require.cache[middlewarePath] = previousMiddleware;
  if (previousShop) require.cache[shopPath] = previousShop;
  else delete require.cache[shopPath];
});
