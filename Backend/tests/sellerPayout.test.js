const assert = require("assert");
const {
  calculateAvailablePayoutPaise,
  payoutAmountToPaise,
} = require("../utils/sellerPayout");

assert.strictEqual(payoutAmountToPaise("125.50"), 12550);
assert.throws(() => payoutAmountToPaise("0.99"), /at least ₹1/);
assert.throws(() => payoutAmountToPaise("10.001"), /at least ₹1/);
assert.throws(() => payoutAmountToPaise("not-a-number"), /at least ₹1/);

assert.strictEqual(
  calculateAvailablePayoutPaise({ earnedPaise: 10000, reservedPaise: 2500, paidPaise: 3000 }),
  4500,
);
assert.strictEqual(
  calculateAvailablePayoutPaise({ earnedPaise: 1000, reservedPaise: 800, paidPaise: 500 }),
  0,
);

(async () => {
  const orderModelPath = require.resolve("../models/order");
  const payoutRequestPath = require.resolve("../models/sellerPayoutRequest.model");
  const servicePath = require.resolve("../services/sellerPayouts");
  const originalOrderModel = require.cache[orderModelPath];
  const originalPayoutRequest = require.cache[payoutRequestPath];
  let orderMatch;
  let requestMatch;

  try {
    require.cache[orderModelPath] = {
      id: orderModelPath,
      filename: orderModelPath,
      loaded: true,
      exports: {
        aggregate: async (pipeline) => {
          orderMatch = pipeline[0].$match;
          return [{ earnedPaise: 10000, completedOrders: 2 }];
        },
      },
    };
    require.cache[payoutRequestPath] = {
      id: payoutRequestPath,
      filename: payoutRequestPath,
      loaded: true,
      exports: {
        aggregate: async (pipeline) => {
          requestMatch = pipeline[0].$match;
          return [{ reservedPaise: 2500, paidPaise: 3000 }];
        },
      },
    };
    delete require.cache[servicePath];
    const { getSellerPayoutBalance } = require("../services/sellerPayouts");
    const balance = await getSellerPayoutBalance("shop-id");

    assert.strictEqual(orderMatch.shopId, "shop-id");
    assert.deepStrictEqual(orderMatch.settlementStatus.$nin, ["settled", "refunded", "cancelled"]);
    assert.deepStrictEqual(requestMatch.status.$in, ["pending", "approved", "paid"]);
    assert.deepStrictEqual(balance, {
      earnedBalance: 100,
      reservedBalance: 25,
      paidBalance: 30,
      balance: 45,
      availablePaise: 4500,
      completedOrders: 2,
    });

    console.log("seller payout tests passed");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    if (originalOrderModel) require.cache[orderModelPath] = originalOrderModel;
    else delete require.cache[orderModelPath];
    if (originalPayoutRequest) require.cache[payoutRequestPath] = originalPayoutRequest;
    else delete require.cache[payoutRequestPath];
    delete require.cache[servicePath];
  }
})();
