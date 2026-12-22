const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const backendPath = path.resolve(__dirname, "..");
const controllerPath = path.join(backendPath, "controllers/menuItem.controller.js");
const modulePaths = {
  shop: path.join(backendPath, "models/shop.model.js"),
  menu: path.join(backendPath, "models/shopMenu.model.js"),
  order: path.join(backendPath, "models/order.js"),
  cloudinary: path.join(backendPath, "utils/cloudinary.js"),
};
const previousModules = Object.fromEntries(
  Object.entries(modulePaths).map(([key, filename]) => [key, require.cache[filename]]),
);
const aggregateCalls = [];
const result = [{ _id: "item-1", name: "Apples", soldCount: 4 }];

const mockModule = (filename, exports) => {
  require.cache[filename] = {
    id: filename,
    filename,
    loaded: true,
    exports,
  };
};

mockModule(modulePaths.shop, {});
mockModule(modulePaths.menu, { collection: { name: "menuitems" } });
mockModule(modulePaths.order, {
  aggregate: async (pipeline) => {
    aggregateCalls.push(pipeline);
    return result;
  },
});
mockModule(modulePaths.cloudinary, async () => null);

delete require.cache[controllerPath];
const { getNearbyBestsellers } = require(controllerPath);

const makeResponse = () => ({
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

test("returns available products ordered by purchased quantity for nearby shops", async () => {
  const res = makeResponse();
  await getNearbyBestsellers(
    { query: { shopIds: "507f1f77bcf86cd799439011,507f1f77bcf86cd799439012" } },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.bestsellers, result);
  assert.deepEqual(
    aggregateCalls[0][0].$match.shopId.$in,
    ["507f1f77bcf86cd799439011", "507f1f77bcf86cd799439012"],
  );
  assert.equal(aggregateCalls[0].at(-2).$limit, 8);
});

test("rejects malformed or excessive shop ID lists before querying orders", async () => {
  const initialCalls = aggregateCalls.length;
  const invalidResponse = makeResponse();
  await getNearbyBestsellers({ query: { shopIds: "invalid" } }, invalidResponse);
  assert.equal(invalidResponse.statusCode, 400);

  const tooManyIds = Array.from({ length: 21 }, () => "507f1f77bcf86cd799439011");
  const excessiveResponse = makeResponse();
  await getNearbyBestsellers({ query: { shopIds: tooManyIds.join(",") } }, excessiveResponse);
  assert.equal(excessiveResponse.statusCode, 400);
  assert.equal(aggregateCalls.length, initialCalls);
});

test.after(() => {
  delete require.cache[controllerPath];
  for (const [key, filename] of Object.entries(modulePaths)) {
    if (previousModules[key]) {
      require.cache[filename] = previousModules[key];
    } else {
      delete require.cache[filename];
    }
  }
});
