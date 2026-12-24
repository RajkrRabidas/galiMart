const assert = require("assert");

const makeRes = () => {
  const res = { statusCode: 200, body: null };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    return body;
  };
  return res;
};

(async () => {
  const modelPaths = [
    "../models/rider.model",
    "../models/shop.model",
    "../models/user.model",
    "../models/order",
    "../models/complaint.model",
    "../models/adminActivity.model",
    "../models/sellerPayoutRequest.model",
  ].map((path) => require.resolve(path));
  const originals = new Map(modelPaths.map((path) => [path, require.cache[path]]));
  const controllerPath = require.resolve("../controllers/admin.controller");
  const originalController = require.cache[controllerPath];
  let orderFilters = [];
  let payoutFilter;

  const mock = (path, exports) => {
    const resolved = require.resolve(path);
    require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
  };

  try {
    mock("../models/rider.model", { countDocuments: async () => 4 });
    mock("../models/shop.model", { countDocuments: async (filter = {}) => filter.isVerified === false ? 2 : 8 });
    mock("../models/user.model", { countDocuments: async () => 120 });
    mock("../models/order", {
      countDocuments: async (filter = {}) => {
        orderFilters.push(filter);
        return filter.status ? 3 : 40;
      },
      aggregate: async () => [{ amount: 1250, count: 18, totalEarning: 190, totalRiderPayout: 35, totalRiderIncentive: 5, todayEarning: 16 }],
    });
    mock("../models/complaint.model", { countDocuments: async () => 6 });
    mock("../models/adminActivity.model", { create: async () => {} });
    mock("../models/sellerPayoutRequest.model", {
      aggregate: async (pipeline) => {
        payoutFilter = pipeline[0].$match;
        return [{ amount: 75, count: 2 }];
      },
    });
    delete require.cache[controllerPath];
    const { getOverview } = require("../controllers/admin.controller");
    const res = makeRes();
    await getOverview({}, res);

    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.users, 120);
    assert.strictEqual(res.body.activeOrders, 3);
    assert.deepStrictEqual(orderFilters[1].status.$in, ["placed", "accepted", "preparing", "ready_for_rider", "rider_assigned", "picked_up", "return_requested"]);
    assert.strictEqual(res.body.revenue.amount, 1250, "revenue is gross paid order value");
    assert.strictEqual(res.body.totalEarning, 190, "platform earnings remain separate");
    assert.strictEqual(res.body.pendingPayouts, 75);
    assert.strictEqual(res.body.pendingPayoutRequests, 2);
    assert.deepStrictEqual(payoutFilter.status.$in, ["pending", "approved"]);
    console.log("admin overview tests passed");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    originals.forEach((value, path) => {
      if (value) require.cache[path] = value;
      else delete require.cache[path];
    });
    if (originalController) require.cache[controllerPath] = originalController;
    else delete require.cache[controllerPath];
  }
})();
