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
  const payoutRequestPath = require.resolve("../models/sellerPayoutRequest.model");
  const activityPath = require.resolve("../models/adminActivity.model");
  const controllerPath = require.resolve("../controllers/admin.controller");
  const originalPayoutRequest = require.cache[payoutRequestPath];
  const originalActivity = require.cache[activityPath];
  let updateFilter;
  let updateDocument;
  let updatedRequest = {
    _id: "0123456789abcdef01234567",
    shopId: "abcdefabcdefabcdefabcdef",
    amount: 25,
    status: "approved",
  };
  const activityLogs = [];

  try {
    require.cache[payoutRequestPath] = {
      id: payoutRequestPath,
      filename: payoutRequestPath,
      loaded: true,
      exports: {
        findOneAndUpdate: async (filter, update) => {
          updateFilter = filter;
          updateDocument = update;
          return updatedRequest;
        },
      },
    };
    require.cache[activityPath] = {
      id: activityPath,
      filename: activityPath,
      loaded: true,
      exports: { create: async (entry) => activityLogs.push(entry) },
    };
    delete require.cache[controllerPath];
    const {
      approveSellerPayoutRequest,
      rejectSellerPayoutRequest,
      markSellerPayoutRequestPaid,
    } = require("../controllers/admin.controller");
    const req = {
      params: { requestId: "0123456789abcdef01234567" },
      user: { _id: "admin-1" },
      body: { reason: "Seller request is eligible for payment" },
    };

    let res = makeRes();
    await approveSellerPayoutRequest(req, res);
    assert.strictEqual(res.statusCode, 200);
    assert.deepStrictEqual(updateFilter, {
      _id: req.params.requestId,
      status: "pending",
      active: true,
    });
    assert.strictEqual(updateDocument.$set.status, "approved");

    res = makeRes();
    await rejectSellerPayoutRequest({ ...req, body: {} }, res);
    assert.strictEqual(res.statusCode, 400, "rejection requires a reason");

    res = makeRes();
    await rejectSellerPayoutRequest({ ...req, body: { reason: "Account details invalid" } }, res);
    assert.strictEqual(res.statusCode, 200);
    assert.deepStrictEqual(updateFilter.status.$in, ["pending", "approved"]);
    assert.strictEqual(updateDocument.$set.status, "rejected");
    assert.strictEqual(updateDocument.$set.active, false);

    res = makeRes();
    await markSellerPayoutRequestPaid(req, res);
    assert.strictEqual(res.statusCode, 400, "paid transition requires a transfer reference");

    res = makeRes();
    await markSellerPayoutRequestPaid({ ...req, body: { transferReference: "UTR-123", reason: "Transfer confirmed by finance" } }, res);
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(updateFilter.status, "approved");
    assert.strictEqual(updateDocument.$set.status, "paid");
    assert.strictEqual(updateDocument.$set.active, false);
    assert.strictEqual(updateDocument.$set.transferReference, "UTR-123");
    assert.strictEqual(activityLogs.length, 3);

    console.log("admin seller payout tests passed");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    if (originalPayoutRequest) require.cache[payoutRequestPath] = originalPayoutRequest;
    else delete require.cache[payoutRequestPath];
    if (originalActivity) require.cache[activityPath] = originalActivity;
    else delete require.cache[activityPath];
    delete require.cache[controllerPath];
  }
})();
