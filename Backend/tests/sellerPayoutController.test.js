const assert = require("assert");

const invoke = (handler, req) => new Promise((resolve, reject) => {
  const res = { statusCode: 200, body: null };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    resolve(res);
    return body;
  };
  handler(req, res, reject);
});

(async () => {
  const shopModelPath = require.resolve("../models/shop.model");
  const payoutRequestPath = require.resolve("../models/sellerPayoutRequest.model");
  const payoutServicePath = require.resolve("../services/sellerPayouts");
  const controllerPath = require.resolve("../controllers/shop.controller");
  const originalShopModel = require.cache[shopModelPath];
  const originalPayoutRequest = require.cache[payoutRequestPath];
  const originalPayoutService = require.cache[payoutServicePath];
  const shop = {
    _id: "shop-1",
    payoutDetails: {
      method: "upi",
      accountHolderName: "Seller",
      upiIdMasked: "se***@bank",
      encryptedPayload: "encrypted-snapshot",
    },
  };
  const createdRequests = [];
  let availablePaise = 5000;
  let activeRequest = null;

  try {
    require.cache[shopModelPath] = {
      id: shopModelPath,
      filename: shopModelPath,
      loaded: true,
      exports: { findOne: () => ({ select: async () => shop }) },
    };
    require.cache[payoutRequestPath] = {
      id: payoutRequestPath,
      filename: payoutRequestPath,
      loaded: true,
      exports: {
        findOne: () => ({ lean: async () => activeRequest }),
        create: async (document) => {
          createdRequests.push(document);
          return {
            _id: "request-1",
            amount: document.amount,
            status: "pending",
            payoutDetails: document.payoutDetails,
            createdAt: new Date("2026-01-01T00:00:00Z"),
          };
        },
      },
    };
    require.cache[payoutServicePath] = {
      id: payoutServicePath,
      filename: payoutServicePath,
      loaded: true,
      exports: {
        getSellerPayoutBalance: async () => ({
          balance: availablePaise / 100,
          availablePaise,
        }),
      },
    };
    delete require.cache[controllerPath];
    const { requestMySellerPayout } = require("../controllers/shop.controller");

    const req = { user: { _id: "owner-1" }, body: { amount: "20.25" } };
    const res = await invoke(requestMySellerPayout, req);

    assert.strictEqual(res.statusCode, 201);
    assert.strictEqual(createdRequests.length, 1);
    assert.strictEqual(createdRequests[0].amount, 20.25);
    assert.strictEqual(createdRequests[0].payoutDetails.encryptedPayload, "encrypted-snapshot");
    assert.strictEqual(res.body.payoutRequest.status, "pending");

    availablePaise = 1000;
    const tooMuchRes = await invoke(requestMySellerPayout, { ...req, body: { amount: "20" } });
    assert.strictEqual(tooMuchRes.statusCode, 400);
    assert.strictEqual(createdRequests.length, 1);

    activeRequest = { _id: "existing-request" };
    const duplicateRes = await invoke(requestMySellerPayout, req);
    assert.strictEqual(duplicateRes.statusCode, 409);
    assert.strictEqual(createdRequests.length, 1);

    console.log("seller payout controller tests passed");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    if (originalShopModel) require.cache[shopModelPath] = originalShopModel;
    else delete require.cache[shopModelPath];
    if (originalPayoutRequest) require.cache[payoutRequestPath] = originalPayoutRequest;
    else delete require.cache[payoutRequestPath];
    if (originalPayoutService) require.cache[payoutServicePath] = originalPayoutService;
    else delete require.cache[payoutServicePath];
    delete require.cache[controllerPath];
  }
})();
