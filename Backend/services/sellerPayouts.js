const orderModel = require("../models/order");
const SellerPayoutRequest = require("../models/sellerPayoutRequest.model");
const { calculateAvailablePayoutPaise, rupeesFromPaise } = require("../utils/sellerPayout");

const getSellerPayoutBalance = async (shopId) => {
  const [earningsResult, payoutTotals] = await Promise.all([
    orderModel.aggregate([
      {
        $match: {
          shopId: String(shopId),
          paymentStatus: "paid",
          status: "delivered",
          settlementStatus: { $nin: ["settled", "refunded", "cancelled"] },
        },
      },
      {
        $group: {
          _id: null,
          earnedPaise: {
            $sum: { $round: [{ $multiply: [{ $ifNull: ["$sellerPayout", 0] }, 100] }, 0] },
          },
          completedOrders: { $sum: 1 },
        },
      },
    ]),
    SellerPayoutRequest.aggregate([
      { $match: { shopId, status: { $in: ["pending", "approved", "paid"] } } },
      {
        $group: {
          _id: null,
          reservedPaise: {
            $sum: {
              $cond: [
                { $in: ["$status", ["pending", "approved"]] },
                { $round: [{ $multiply: ["$amount", 100] }, 0] },
                0,
              ],
            },
          },
          paidPaise: {
            $sum: {
              $cond: [
                { $eq: ["$status", "paid"] },
                { $round: [{ $multiply: ["$amount", 100] }, 0] },
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const earnings = earningsResult[0] || { earnedPaise: 0, completedOrders: 0 };
  const payouts = payoutTotals[0] || { reservedPaise: 0, paidPaise: 0 };
  const availablePaise = calculateAvailablePayoutPaise({
    earnedPaise: earnings.earnedPaise,
    reservedPaise: payouts.reservedPaise,
    paidPaise: payouts.paidPaise,
  });

  return {
    earnedBalance: rupeesFromPaise(earnings.earnedPaise),
    reservedBalance: rupeesFromPaise(payouts.reservedPaise),
    paidBalance: rupeesFromPaise(payouts.paidPaise),
    balance: rupeesFromPaise(availablePaise),
    availablePaise,
    completedOrders: earnings.completedOrders,
  };
};

module.exports = { getSellerPayoutBalance };
