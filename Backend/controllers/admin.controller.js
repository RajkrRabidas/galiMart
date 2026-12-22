const riderModel = require("../models/rider.model");
const shopModel = require("../models/shop.model");
const { Types } = require("mongoose");
const userModel = require("../models/user.model");
const orderModel = require("../models/order");
const complaintModel = require("../models/complaint.model");
const adminActivityModel = require("../models/adminActivity.model");
const SellerPayoutRequest = require("../models/sellerPayoutRequest.model");
const { decryptPayoutDetails, toPublicPayoutDetails } = require("../utils/payoutDetails");

const logActivity = (req, action, entityType, entityId, reason = null, metadata = null) =>
  adminActivityModel.create({ adminId: req.user._id, action, entityType, entityId: entityId ? String(entityId) : null, reason, metadata });

const findByIdOrBadRequest = (id, label, res) => {
  if (typeof id !== "string" || !Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: `Invalid ${label} id` });
    return false;
  }

  return true;
};

const getPendingShops = async (req, res) => {
  const shops = await shopModel.find({ isVerified: false, status: { $ne: "rejected" } }).lean();

  res.json({
    count: shops.length,
    shops,
  });
};

const getVerifiedShops = async (req, res) => {
  const shops = await shopModel.find({ isVerified: true }).lean();
  res.json({ count: shops.length, shops });
};

const verifyShop = async (req, res) => {
  const { shopId } = req.params;
  const reason = String(req.body?.reason || "").trim();

  if (typeof shopId !== "string") {
    return res.status(400).json({
      message: "Invalid shop id",
    });
  }

  if (!Types.ObjectId.isValid(shopId)) {
    return res.status(400).json({
      message: "Invalid Object id",
    });
  }

  const shop = await shopModel.findOne({ _id: shopId });
  if (!shop) {
    return res.status(404).json({ message: "Shop not found" });
  }

  const result = await shopModel.updateOne(
    { _id: shopId },
    { $set: { isVerified: true, status: "approved", verificationReason: reason || null, verifiedAt: new Date(), verifiedBy: req.user._id, updatedAt: new Date() } },
  );

  if (result.matchedCount === 0) {
    return res.status(404).json({ message: "Shop not found" });
  }

  await logActivity(req, "approve", "shop", shopId, reason);

  res.json({ message: "Shop verified successfully" });
};

const rejectShop = async (req, res) => {
  const { shopId } = req.params;
  const reason = String(req.body?.reason || "").trim();
  if (!findByIdOrBadRequest(shopId, "shop", res)) return;
  if (!reason) return res.status(400).json({ message: "Rejection reason is required" });
  const result = await shopModel.updateOne({ _id: shopId }, { $set: { isVerified: false, status: "rejected", verificationReason: reason, verifiedAt: null, verifiedBy: null, updatedAt: new Date() } });
  if (!result.matchedCount) return res.status(404).json({ message: "Shop not found" });
  await logActivity(req, "reject", "shop", shopId, reason);
  res.json({ message: "Shop rejected successfully" });
};

const unverifyShop = async (req, res) => {
  const { shopId } = req.params;
  if (!findByIdOrBadRequest(shopId, "shop", res)) return;

  const result = await shopModel.updateOne(
    { _id: shopId },
    { $set: { isVerified: false, status: "pending", updatedAt: new Date() } },
  );

  if (result.matchedCount === 0) return res.status(404).json({ message: "Shop not found" });
  res.json({ message: "Shop unverified successfully" });
};

const getShopDetails = async (req, res) => {
  const { shopId } = req.params;

  if (!findByIdOrBadRequest(shopId, "shop", res)) return;

  const shop = await shopModel.findById(shopId).lean();
  if (!shop) return res.status(404).json({ message: "Shop not found" });

  res.json({ shop });
};

const reviewMedicineCompliance = async (req, res) => {
  const { shopId } = req.params;
  if (!findByIdOrBadRequest(shopId, "shop", res)) return;
  const { action } = req.body || {};
  const reason = String(req.body?.reason || "").trim();
  if (!["approve", "reject"].includes(action)) return res.status(400).json({ message: "Choose approve or reject" });
  if (action === "reject" && !reason) return res.status(400).json({ message: "A rejection reason is required" });

  const shop = await shopModel.findById(shopId);
  if (!shop) return res.status(404).json({ message: "Shop not found" });
  if (shop.shopType !== "medicine") return res.status(400).json({ message: "Pharmacy compliance applies only to medicine shops" });
  const compliance = shop.medicineCompliance;
  if (!compliance) return res.status(400).json({ message: "No pharmacy licence submission is available to review" });
  if (action === "approve" && (
    !compliance?.licenseType ||
    !compliance.licenseNumber ||
    !compliance.licenseState ||
    !compliance.licenseDocument ||
    !compliance.pharmacistRegistrationNumber ||
    !compliance.licenseExpiry ||
    new Date(compliance.licenseExpiry) <= new Date()
  )) {
    return res.status(400).json({ message: "A complete, current licence submission is required before approval" });
  }
  compliance.status = action === "approve" ? "verified" : "rejected";
  compliance.reviewedAt = new Date();
  compliance.reviewedBy = req.user._id;
  compliance.rejectionReason = action === "reject" ? reason : null;
  await shop.save();
  await logActivity(req, action, "medicine_compliance", shopId, reason || null);
  return res.json({ message: `Pharmacy licence ${action === "approve" ? "approved" : "rejected"}` });
};

const getPendingRiders = async (req, res) => {
  const riders = await riderModel.find({ isVerified: false, verificationStatus: { $ne: "rejected" } }).lean();

  res.json({
    count: riders.length,
    riders,
  });
};

const getVerifiedRiders = async (req, res) => {
  const riders = await riderModel.find({ isVerified: true, verificationStatus: "approved" }).lean();
  res.json({ count: riders.length, riders });
};

const verifyRider = async (req, res) => {
  const { riderId } = req.params;
  const reason = String(req.body?.reason || "").trim();

  if (typeof riderId !== "string") {
    return res.status(400).json({
      message: "Invalid rider id",
    });
  }

  if (!Types.ObjectId.isValid(riderId)) {
    return res.status(400).json({
      message: "Invalid Object id",
    });
  }

  const rider = await riderModel.findOne({ _id: riderId });
  if (!rider) {
    return res.status(404).json({ message: "Rider not found" });
  }

  const result = await riderModel.updateOne(
    { _id: riderId },
    { $set: { isVerified: true, verificationStatus: "approved", verificationReason: reason || null, verifiedAt: new Date(), verifiedBy: req.user._id, isSuspended: false, updatedAt: new Date() } },
  );

  if (result.matchedCount === 0) {
    return res.status(404).json({ message: "Rider not found" });
  }

  await logActivity(req, "approve", "rider", riderId, reason);

  res.json({ message: "Rider verified successfully" });
};

const rejectRider = async (req, res) => {
  const { riderId } = req.params;
  const reason = String(req.body?.reason || "").trim();
  if (!findByIdOrBadRequest(riderId, "rider", res)) return;
  if (!reason) return res.status(400).json({ message: "Rejection reason is required" });
  const result = await riderModel.updateOne({ _id: riderId }, { $set: { isVerified: false, verificationStatus: "rejected", verificationReason: reason, verifiedAt: null, verifiedBy: null, updatedAt: new Date() } });
  if (!result.matchedCount) return res.status(404).json({ message: "Rider not found" });
  await logActivity(req, "reject", "rider", riderId, reason);
  res.json({ message: "Rider rejected successfully" });
};

const updateEntitySuspension = async (req, res, model, type, id) => {
  if (!findByIdOrBadRequest(id, type, res)) return;
  const suspended = req.body?.suspended === true;
  const reason = String(req.body?.reason || "").trim();
  if (suspended && !reason) return res.status(400).json({ message: "Suspension reason is required" });
  const update = type === "shop"
    ? { status: suspended ? "suspended" : "approved" }
    : { isSuspended: suspended, suspensionReason: suspended ? reason : null };
  const result = await model.updateOne({ _id: id }, { $set: { ...update, updatedAt: new Date() } });
  if (!result.matchedCount) return res.status(404).json({ message: `${type} not found` });
  await logActivity(req, suspended ? "suspend" : "activate", type, id, reason);
  res.json({ message: `${type} ${suspended ? "suspended" : "activated"} successfully` });
};

const suspendShop = (req, res) => updateEntitySuspension(req, res, shopModel, "shop", req.params.shopId);
const suspendRider = (req, res) => updateEntitySuspension(req, res, riderModel, "rider", req.params.riderId);

const getUsers = async (req, res) => {
  const search = String(req.query.search || "").trim();
  const filter = search ? { phone: { $regex: search.replace(/\D/g, ""), $options: "i" } } : {};
  const users = await userModel.find(filter).select("phone role isVerified isBlocked isDeleted createdAt lastLogin").sort({ createdAt: -1 }).limit(100).lean();
  res.json({ count: users.length, users });
};

const updateUserStatus = async (req, res) => {
  if (!findByIdOrBadRequest(req.params.userId, "user", res)) return;
  const blocked = req.body?.blocked === true;
  const reason = String(req.body?.reason || "").trim();
  if (blocked && !reason) return res.status(400).json({ message: "Block reason is required" });
  const result = await userModel.updateOne({ _id: req.params.userId }, { $set: { isBlocked: blocked, suspensionReason: blocked ? reason : null } });
  if (!result.matchedCount) return res.status(404).json({ message: "User not found" });
  await logActivity(req, blocked ? "block" : "unblock", "user", req.params.userId, reason);
  res.json({ message: `User ${blocked ? "blocked" : "unblocked"} successfully` });
};

const getOrders = async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
  const orders = await orderModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ count: orders.length, orders });
};

const getManualPayoutQueue = async (req, res) => {
  const completedPaidOrderMatch = {
    paymentStatus: "paid",
    status: "delivered",
    settlementStatus: { $nin: ["refunded", "cancelled"] },
  };

  const [sellerRequests, riderTotals] = await Promise.all([
    SellerPayoutRequest.find({ status: { $in: ["pending", "approved"] } })
      .sort({ createdAt: 1 })
      .lean(),
    orderModel.aggregate([
      { $match: { ...completedPaidOrderMatch, riderId: { $nin: [null, ""] } } },
      {
        $group: {
          _id: "$riderId",
          amount: {
            $sum: {
              $cond: [
                { $gt: [{ $ifNull: ["$riderPayout", 0] }, 0] },
                "$riderPayout",
                { $ifNull: ["$riderAmount", 0] },
              ],
            },
          },
          completedOrders: { $sum: 1 },
        },
      },
      { $match: { amount: { $gt: 0 } } },
    ]),
  ]);

  const [shops, riders] = await Promise.all([
    sellerRequests.length
      ? shopModel.find({ _id: { $in: sellerRequests.map(({ shopId }) => shopId) } })
          .select("name phone")
          .lean()
      : [],
    riderTotals.length
      ? riderModel
          .find({ _id: { $in: riderTotals.map(({ _id }) => _id) } })
          .select("name phoneNumber payoutDetails.method payoutDetails.accountHolderName payoutDetails.accountLast4 payoutDetails.upiIdMasked payoutDetails.updatedAt")
          .lean()
      : [],
  ]);

  const shopById = new Map(shops.map((shop) => [String(shop._id), shop]));
  const riderById = new Map(riders.map((rider) => [String(rider._id), rider]));
  const sellerPayouts = sellerRequests.map((payoutRequest) => {
    const shop = shopById.get(String(payoutRequest.shopId));
    return {
      entityId: String(payoutRequest.shopId),
      requestId: String(payoutRequest._id),
      name: shop?.name || "Unknown shop",
      phone: shop?.phone || null,
      amount: payoutRequest.amount,
      cumulativeEarnings: payoutRequest.amount,
      status: payoutRequest.status,
      requestedAt: payoutRequest.createdAt,
      payoutDetails: toPublicPayoutDetails(payoutRequest.payoutDetails),
    };
  });
  const riderPayouts = riderTotals.map((total) => {
    const rider = riderById.get(String(total._id));
    return {
      entityId: String(total._id),
      name: rider?.name || "Unknown rider",
      phone: rider?.phoneNumber || null,
      cumulativeEarnings: total.amount,
      completedDeliveries: total.completedOrders,
      payoutDetails: toPublicPayoutDetails(rider?.payoutDetails),
    };
  });

  await logActivity(req, "view_manual_payout_queue", "payout", null, null, {
    sellerCount: sellerPayouts.length,
    riderCount: riderPayouts.length,
  });

  return res.json({
    sellers: sellerPayouts,
    riders: riderPayouts,
    note: "Seller requests reserve their amount until rejected or marked paid. For riders, amounts remain cumulative and must be reconciled manually.",
  });
};

const getManualPayoutRequestDetails = async (req, res) => {
  const { requestId } = req.params;
  if (!findByIdOrBadRequest(requestId, "payout request", res)) return;

  const payoutRequest = await SellerPayoutRequest.findById(requestId)
    .select("+payoutDetails.encryptedPayload");
  if (!payoutRequest) return res.status(404).json({ message: "Payout request not found." });

  let details;
  try {
    details = decryptPayoutDetails(payoutRequest.payoutDetails);
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message });
  }
  if (!details) {
    return res.status(404).json({ message: "Payout details are not available for this request." });
  }

  await logActivity(req, "view_payout_request_details", "payout_request", requestId);
  return res.json({ payoutDetails: details });
};

const approveSellerPayoutRequest = async (req, res) => {
  const { requestId } = req.params;
  if (!findByIdOrBadRequest(requestId, "payout request", res)) return;

  const payoutRequest = await SellerPayoutRequest.findOneAndUpdate(
    { _id: requestId, status: "pending", active: true },
    { $set: { status: "approved", reviewedBy: req.user._id, reviewedAt: new Date() } },
    { new: true },
  );
  if (!payoutRequest) {
    return res.status(409).json({ message: "Only pending payout requests can be approved." });
  }

  await logActivity(req, "approve", "payout_request", requestId, null, {
    shopId: String(payoutRequest.shopId),
    amount: payoutRequest.amount,
  });
  return res.json({ message: "Payout request approved.", payoutRequest });
};

const rejectSellerPayoutRequest = async (req, res) => {
  const { requestId } = req.params;
  if (!findByIdOrBadRequest(requestId, "payout request", res)) return;

  const reason = String(req.body?.reason || "").trim();
  if (!reason || reason.length > 500) {
    return res.status(400).json({ message: "Enter a rejection reason (up to 500 characters)." });
  }

  const payoutRequest = await SellerPayoutRequest.findOneAndUpdate(
    { _id: requestId, status: { $in: ["pending", "approved"] }, active: true },
    {
      $set: {
        status: "rejected",
        active: false,
        rejectionReason: reason,
        reviewedBy: req.user._id,
        reviewedAt: new Date(),
      },
    },
    { new: true },
  );
  if (!payoutRequest) {
    return res.status(409).json({ message: "Only open payout requests can be rejected." });
  }

  await logActivity(req, "reject", "payout_request", requestId, reason, {
    shopId: String(payoutRequest.shopId),
    amount: payoutRequest.amount,
  });
  return res.json({ message: "Payout request rejected.", payoutRequest });
};

const markSellerPayoutRequestPaid = async (req, res) => {
  const { requestId } = req.params;
  if (!findByIdOrBadRequest(requestId, "payout request", res)) return;

  const transferReference = String(req.body?.transferReference || "").trim();
  if (!transferReference || transferReference.length > 120) {
    return res.status(400).json({ message: "Enter the bank/UPI transfer reference (up to 120 characters)." });
  }

  const payoutRequest = await SellerPayoutRequest.findOneAndUpdate(
    { _id: requestId, status: "approved", active: true },
    {
      $set: {
        status: "paid",
        active: false,
        transferReference,
        paidBy: req.user._id,
        paidAt: new Date(),
      },
    },
    { new: true },
  );
  if (!payoutRequest) {
    return res.status(409).json({ message: "Only approved payout requests can be marked paid." });
  }

  await logActivity(req, "mark_paid", "payout_request", requestId, null, {
    shopId: String(payoutRequest.shopId),
    amount: payoutRequest.amount,
    transferReference,
  });
  return res.json({ message: "Payout marked as paid.", payoutRequest });
};

const getManualPayoutDetails = async (req, res) => {
  const { type, entityId } = req.params;
  if (!["seller", "rider"].includes(type)) {
    return res.status(400).json({ message: "Payout type must be seller or rider." });
  }
  if (!findByIdOrBadRequest(entityId, "payout entity", res)) return;

  const match = {
    paymentStatus: "paid",
    status: "delivered",
    settlementStatus: { $nin: ["refunded", "cancelled"] },
    [type === "seller" ? "shopId" : "riderId"]: entityId,
  };
  const amountExpression = type === "seller"
    ? { $ifNull: ["$sellerPayout", 0] }
    : {
        $cond: [
          { $gt: [{ $ifNull: ["$riderPayout", 0] }, 0] },
          "$riderPayout",
          { $ifNull: ["$riderAmount", 0] },
        ],
      };
  const [earnings] = await orderModel.aggregate([
    { $match: match },
    { $group: { _id: null, amount: { $sum: amountExpression } } },
  ]);
  if (!earnings?.amount) {
    return res.status(404).json({ message: "No completed earnings are available for this payout." });
  }

  const model = type === "seller" ? shopModel : riderModel;
  const entity = await model
    .findById(entityId)
    .select("name payoutDetails.method payoutDetails.accountHolderName +payoutDetails.encryptedPayload");
  if (!entity) {
    return res.status(404).json({ message: `${type === "seller" ? "Shop" : "Rider"} not found.` });
  }

  let details;
  try {
    details = decryptPayoutDetails(entity.payoutDetails);
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message });
  }
  if (!details) {
    return res.status(404).json({ message: "Payout details have not been provided yet." });
  }

  await logActivity(req, "view_manual_payout_details", type, entityId);
  return res.json({ payoutDetails: details });
};

const getOverview = async (req, res) => {
  const [users, shops, riders, pendingShops, pendingRiders, orders, revenue, complaints] = await Promise.all([
    userModel.countDocuments(), shopModel.countDocuments(), riderModel.countDocuments(),
    shopModel.countDocuments({ isVerified: false, status: { $ne: "rejected" } }), riderModel.countDocuments({ isVerified: false, verificationStatus: { $ne: "rejected" } }),
    orderModel.countDocuments(),
    orderModel.aggregate([
      {
        $match: { paymentStatus: "paid" },
      },
      {
        $group: {
          _id: null,
          amount: { $sum: { $ifNull: ["$totalAmount", 0] } },
          count: { $sum: 1 },
          totalEarning: { $sum: { $ifNull: ["$platformRevenue", 0] } },
          totalRiderPayout: { $sum: { $ifNull: ["$riderPayout", 0] } },
          totalRiderIncentive: { $sum: { $ifNull: ["$riderIncentive", 0] } },
          todayEarning: {
            $sum: {
              $cond: [
                {
                  $gte: [
                    "$createdAt",
                    new Date(new Date().setHours(0, 0, 0, 0)),
                  ],
                },
                { $ifNull: ["$platformRevenue", 0] },
                0,
              ],
            },
          },
        },
      },
    ]),
    complaintModel.countDocuments({ status: { $in: ["open", "in_progress"] } }),
  ]);

  const summary = revenue[0] || {
    amount: 0,
    count: 0,
    totalEarning: 0,
    totalRiderPayout: 0,
    totalRiderIncentive: 0,
    todayEarning: 0,
  };

  const totalEarning = Number(summary.totalEarning || 0);
  const todayEarning = Number(summary.todayEarning || 0);
  const actualEarning = Math.max(0, totalEarning - Number(summary.totalRiderPayout || 0));
  const profit = Math.max(0, actualEarning - Number(summary.totalRiderIncentive || 0));

  res.json({
    users,
    shops,
    riders,
    pendingShops,
    pendingRiders,
    orders,
    openComplaints: complaints,
    revenue: { amount: totalEarning, count: summary.count },
    totalEarning,
    todayEarning,
    actualEarning,
    profit,
  });
};

const getComplaints = async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {};
  const complaints = await complaintModel.find(filter).populate("raisedBy", "phone role").sort({ createdAt: -1 }).limit(100).lean();
  res.json({ count: complaints.length, complaints });
};

const updateComplaint = async (req, res) => {
  if (!findByIdOrBadRequest(req.params.complaintId, "complaint", res)) return;
  const { status, adminReply } = req.body || {};
  if (!["open", "in_progress", "resolved", "rejected"].includes(status)) return res.status(400).json({ message: "Invalid complaint status" });
  const result = await complaintModel.updateOne({ _id: req.params.complaintId }, { $set: { status, adminReply: adminReply || null, resolvedBy: ["resolved", "rejected"].includes(status) ? req.user._id : null, resolvedAt: ["resolved", "rejected"].includes(status) ? new Date() : null } });
  if (!result.matchedCount) return res.status(404).json({ message: "Complaint not found" });
  await logActivity(req, "update_status", "complaint", req.params.complaintId, adminReply);
  res.json({ message: "Complaint updated successfully" });
};

const getActivityLogs = async (req, res) => {
  const logs = await adminActivityModel.find().populate("adminId", "phone role").sort({ createdAt: -1 }).limit(200).lean();
  res.json({ count: logs.length, logs });
};

const unverifyRider = async (req, res) => {
  const { riderId } = req.params;
  if (!findByIdOrBadRequest(riderId, "rider", res)) return;

  const result = await riderModel.updateOne(
    { _id: riderId },
    { $set: { isVerified: false, verificationStatus: "pending", updatedAt: new Date() } },
  );

  if (result.matchedCount === 0) return res.status(404).json({ message: "Rider not found" });
  res.json({ message: "Rider unverified successfully" });
};

const getRiderDetails = async (req, res) => {
  const { riderId } = req.params;

  if (!findByIdOrBadRequest(riderId, "rider", res)) return;

  const rider = await riderModel.findById(riderId).lean();
  if (!rider) return res.status(404).json({ message: "Rider not found" });

  res.json({ rider });
};

module.exports = {
  getOverview,
  getUsers,
  updateUserStatus,
  getOrders,
  getManualPayoutQueue,
  getManualPayoutDetails,
  getManualPayoutRequestDetails,
  approveSellerPayoutRequest,
  rejectSellerPayoutRequest,
  markSellerPayoutRequestPaid,
  getComplaints,
  updateComplaint,
  getActivityLogs,
  getPendingShops,
  getVerifiedShops,
  getShopDetails,
  reviewMedicineCompliance,
  verifyShop,
  rejectShop,
  suspendShop,
  unverifyShop,
  getPendingRiders,
  getVerifiedRiders,
  getRiderDetails,
  verifyRider,
  rejectRider,
  suspendRider,
  unverifyRider,
};
