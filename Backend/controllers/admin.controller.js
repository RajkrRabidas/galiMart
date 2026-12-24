const riderModel = require("../models/rider.model");
const shopModel = require("../models/shop.model");
const { Types } = require("mongoose");
const userModel = require("../models/user.model");
const orderModel = require("../models/order");
const complaintModel = require("../models/complaint.model");
const adminActivityModel = require("../models/adminActivity.model");
const SellerPayoutRequest = require("../models/sellerPayoutRequest.model");
const orderStatusHistoryModel = require("../models/orderStatusHistory.model");
const { decryptPayoutDetails, toPublicPayoutDetails } = require("../utils/payoutDetails");
const { emitRealtimeEvent } = require("../services/realtime.service");

const logActivity = (req, action, entityType, entityId, reason = null, metadata = null, auditValues = {}) =>
  adminActivityModel.create({
    adminId: req.user._id,
    action,
    entityType,
    entityId: entityId ? String(entityId) : null,
    reason,
    metadata,
    oldValue: auditValues.oldValue ?? null,
    newValue: auditValues.newValue ?? null,
  });

const findByIdOrBadRequest = (id, label, res) => {
  if (typeof id !== "string" || !Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: `Invalid ${label} id` });
    return false;
  }

  return true;
};

const redactShopSensitiveData = (shop) => {
  if (!shop) return shop;
  delete shop.aadharNumber;
  delete shop.aadharImage;
  delete shop.payoutDetails;
  if (shop.medicineCompliance) {
    delete shop.medicineCompliance.licenseDocument;
    delete shop.medicineCompliance.licenseNumber;
    delete shop.medicineCompliance.pharmacistRegistrationNumber;
  }
  return shop;
};

const redactRiderSensitiveData = (rider) => {
  if (!rider) return rider;
  delete rider.aadharNumber;
  delete rider.aadharImage;
  delete rider.drivingLicenseNumber;
  delete rider.payoutDetails;
  return rider;
};

const redactAuditValue = (value) => {
  if (Array.isArray(value)) return value.map(redactAuditValue);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [
    key,
    /phone|email|aadhar|aadhaar|license|bank|upi|accountnumber|ifsc/i.test(key)
      ? "[restricted]"
      : redactAuditValue(child),
  ]));
};

const getPendingShops = async (req, res) => {
  const shops = await shopModel.find({ isVerified: false, status: { $ne: "rejected" } }).populate("ownerId", "fullName phone").lean();

  res.json({
    count: shops.length,
    shops: shops.map(redactShopSensitiveData),
  });
};

const getRejectedShops = async (req, res) => {
  const shops = await shopModel.find({ status: "rejected" }).populate("ownerId", "fullName phone").lean();
  res.json({ count: shops.length, shops: shops.map(redactShopSensitiveData) });
};

const getVerifiedShops = async (req, res) => {
  const shops = await shopModel.find({ isVerified: true }).populate("ownerId", "fullName phone").lean();
  res.json({ count: shops.length, shops: shops.map(redactShopSensitiveData) });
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
  const oldValue = { status: shop.status, isVerified: shop.isVerified };

  const result = await shopModel.updateOne(
    { _id: shopId },
    { $set: { isVerified: true, status: "approved", verificationReason: reason || null, verifiedAt: new Date(), verifiedBy: req.user._id, updatedAt: new Date() } },
  );

  if (result.matchedCount === 0) {
    return res.status(404).json({ message: "Shop not found" });
  }

  await logActivity(req, "approve", "shop", shopId, reason || null, null, {
    oldValue,
    newValue: { status: "approved", isVerified: true },
  });

  res.json({ message: "Shop verified successfully" });
};

const rejectShop = async (req, res) => {
  const { shopId } = req.params;
  const reason = String(req.body?.reason || "").trim();
  if (!findByIdOrBadRequest(shopId, "shop", res)) return;
  if (!reason) return res.status(400).json({ message: "Rejection reason is required" });
  const shop = await shopModel.findById(shopId).select("status isVerified");
  if (!shop) return res.status(404).json({ message: "Shop not found" });
  const result = await shopModel.updateOne({ _id: shopId }, { $set: { isVerified: false, status: "rejected", verificationReason: reason, verifiedAt: null, verifiedBy: null, updatedAt: new Date() } });
  if (!result.matchedCount) return res.status(404).json({ message: "Shop not found" });
  await logActivity(req, "reject", "shop", shopId, reason, null, {
    oldValue: { status: shop.status, isVerified: shop.isVerified },
    newValue: { status: "rejected", isVerified: false },
  });
  res.json({ message: "Shop rejected successfully" });
};

const unverifyShop = async (req, res) => {
  const { shopId } = req.params;
  if (!findByIdOrBadRequest(shopId, "shop", res)) return;
  const shop = await shopModel.findById(shopId).select("status isVerified");
  if (!shop) return res.status(404).json({ message: "Shop not found" });

  const result = await shopModel.updateOne(
    { _id: shopId },
    { $set: { isVerified: false, status: "pending", updatedAt: new Date() } },
  );

  if (result.matchedCount === 0) return res.status(404).json({ message: "Shop not found" });
  await logActivity(req, "unverify", "shop", shopId, null, null, {
    oldValue: { status: shop.status, isVerified: shop.isVerified },
    newValue: { status: "pending", isVerified: false },
  });
  res.json({ message: "Shop unverified successfully" });
};

const getShopDetails = async (req, res) => {
  const { shopId } = req.params;

  if (!findByIdOrBadRequest(shopId, "shop", res)) return;

  const shop = await shopModel.findById(shopId).populate("ownerId", "fullName").lean();
  if (!shop) return res.status(404).json({ message: "Shop not found" });

  return res.json({ shop: redactShopSensitiveData(shop) });
};

const getShopVerificationDocuments = async (req, res) => {
  const { shopId } = req.params;
  if (!findByIdOrBadRequest(shopId, "shop", res)) return;
  const shop = await shopModel.findById(shopId)
    .select("aadharNumber aadharImage medicineCompliance")
    .lean();
  if (!shop) return res.status(404).json({ message: "Shop not found" });
  await logActivity(req, "view_verification_documents", "shop", shopId);
  return res.json({
    documents: {
      aadharNumber: shop.aadharNumber,
      aadharImage: shop.aadharImage,
      medicineCompliance: shop.medicineCompliance || null,
    },
  });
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
  const oldStatus = compliance.status;
  compliance.status = action === "approve" ? "verified" : "rejected";
  compliance.reviewedAt = new Date();
  compliance.reviewedBy = req.user._id;
  compliance.rejectionReason = action === "reject" ? reason : null;
  await shop.save();
  await logActivity(req, action, "medicine_compliance", shopId, reason || null, null, {
    oldValue: { status: oldStatus },
    newValue: { status: compliance.status },
  });
  return res.json({ message: `Pharmacy licence ${action === "approve" ? "approved" : "rejected"}` });
};

const getPendingRiders = async (req, res) => {
  const riders = await riderModel.find({ isVerified: false, verificationStatus: { $ne: "rejected" } }).lean();

  res.json({
    count: riders.length,
    riders: riders.map(redactRiderSensitiveData),
  });
};

const getRejectedRiders = async (req, res) => {
  const riders = await riderModel.find({ verificationStatus: "rejected" }).lean();
  res.json({ count: riders.length, riders: riders.map(redactRiderSensitiveData) });
};

const getVerifiedRiders = async (req, res) => {
  const riders = await riderModel.find({ isVerified: true, verificationStatus: "approved" }).lean();
  res.json({ count: riders.length, riders: riders.map(redactRiderSensitiveData) });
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
  const oldValue = { verificationStatus: rider.verificationStatus, isVerified: rider.isVerified };

  const result = await riderModel.updateOne(
    { _id: riderId },
    { $set: { isVerified: true, verificationStatus: "approved", verificationReason: reason || null, verifiedAt: new Date(), verifiedBy: req.user._id, isSuspended: false, updatedAt: new Date() } },
  );

  if (result.matchedCount === 0) {
    return res.status(404).json({ message: "Rider not found" });
  }

  await logActivity(req, "approve", "rider", riderId, reason || null, null, {
    oldValue,
    newValue: { verificationStatus: "approved", isVerified: true },
  });

  res.json({ message: "Rider verified successfully" });
};

const rejectRider = async (req, res) => {
  const { riderId } = req.params;
  const reason = String(req.body?.reason || "").trim();
  if (!findByIdOrBadRequest(riderId, "rider", res)) return;
  if (!reason) return res.status(400).json({ message: "Rejection reason is required" });
  const rider = await riderModel.findById(riderId).select("verificationStatus isVerified");
  if (!rider) return res.status(404).json({ message: "Rider not found" });
  const result = await riderModel.updateOne({ _id: riderId }, { $set: { isVerified: false, verificationStatus: "rejected", verificationReason: reason, verifiedAt: null, verifiedBy: null, updatedAt: new Date() } });
  if (!result.matchedCount) return res.status(404).json({ message: "Rider not found" });
  await logActivity(req, "reject", "rider", riderId, reason, null, {
    oldValue: { verificationStatus: rider.verificationStatus, isVerified: rider.isVerified },
    newValue: { verificationStatus: "rejected", isVerified: false },
  });
  res.json({ message: "Rider rejected successfully" });
};

const updateEntitySuspension = async (req, res, model, type, id) => {
  if (!findByIdOrBadRequest(id, type, res)) return;
  const suspended = req.body?.suspended === true;
  const reason = String(req.body?.reason || "").trim();
  if (suspended && !reason) return res.status(400).json({ message: "Suspension reason is required" });
  const entity = await model.findById(id).select(type === "shop" ? "status" : "isSuspended");
  if (!entity) return res.status(404).json({ message: `${type} not found` });
  const oldStatus = type === "shop" ? entity.status : entity.isSuspended ? "suspended" : "active";
  const update = type === "shop"
    ? { status: suspended ? "suspended" : "approved" }
    : { isSuspended: suspended, suspensionReason: suspended ? reason : null };
  const result = await model.updateOne({ _id: id }, { $set: { ...update, updatedAt: new Date() } });
  if (!result.matchedCount) return res.status(404).json({ message: `${type} not found` });
  await logActivity(req, suspended ? "suspend" : "activate", type, id, reason || null, null, {
    oldValue: { status: oldStatus },
    newValue: { status: suspended ? "suspended" : "active" },
  });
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
  const user = await userModel.findById(req.params.userId).select("isBlocked role isPlatformOwner");
  if (!user) return res.status(404).json({ message: "User not found" });
  if (user.role === "admin" || user.isPlatformOwner) {
    return res.status(403).json({ message: "Admin accounts cannot be suspended through user management." });
  }
  const result = await userModel.updateOne({ _id: req.params.userId }, { $set: { isBlocked: blocked, suspensionReason: blocked ? reason : null } });
  if (!result.matchedCount) return res.status(404).json({ message: "User not found" });
  await logActivity(req, blocked ? "block" : "unblock", "user", req.params.userId, reason || null, null, {
    oldValue: { status: user.isBlocked ? "suspended" : "active" },
    newValue: { status: blocked ? "suspended" : "active" },
  });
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
  const reason = String(req.body?.reason || "").trim();
  if (!reason || reason.length > 500) {
    return res.status(400).json({ message: "Enter an approval reason (up to 500 characters)." });
  }

  const payoutRequest = await SellerPayoutRequest.findOneAndUpdate(
    { _id: requestId, status: "pending", active: true },
    { $set: { status: "approved", reviewedBy: req.user._id, reviewedAt: new Date() } },
    { new: true },
  );
  if (!payoutRequest) {
    return res.status(409).json({ message: "Only pending payout requests can be approved." });
  }

  await logActivity(req, "approve", "payout_request", requestId, reason, {
    shopId: String(payoutRequest.shopId),
    amount: payoutRequest.amount,
  }, {
    oldValue: { status: "pending" },
    newValue: { status: "approved", amount: payoutRequest.amount },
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
  }, {
    oldValue: { status: "pending_or_approved", amount: payoutRequest.amount },
    newValue: { status: "rejected", amount: payoutRequest.amount },
  });
  return res.json({ message: "Payout request rejected.", payoutRequest });
};

const markSellerPayoutRequestPaid = async (req, res) => {
  const { requestId } = req.params;
  if (!findByIdOrBadRequest(requestId, "payout request", res)) return;

  const transferReference = String(req.body?.transferReference || "").trim();
  const reason = String(req.body?.reason || "").trim();
  if (!transferReference || transferReference.length > 120) {
    return res.status(400).json({ message: "Enter the bank/UPI transfer reference (up to 120 characters)." });
  }
  if (!reason || reason.length > 500) {
    return res.status(400).json({ message: "Enter a reason for marking this payout as paid (up to 500 characters)." });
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

  await logActivity(req, "mark_paid", "payout_request", requestId, reason, {
    shopId: String(payoutRequest.shopId),
    amount: payoutRequest.amount,
    transferReference,
  }, {
    oldValue: { status: "approved", amount: payoutRequest.amount },
    newValue: { status: "paid", amount: payoutRequest.amount },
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
  const [users, shops, riders, pendingShops, pendingRiders, orders, activeOrders, revenue, pendingPayouts, complaints] = await Promise.all([
    userModel.countDocuments(), shopModel.countDocuments(), riderModel.countDocuments(),
    shopModel.countDocuments({ isVerified: false, status: { $ne: "rejected" } }), riderModel.countDocuments({ isVerified: false, verificationStatus: { $ne: "rejected" } }),
    orderModel.countDocuments(),
    orderModel.countDocuments({ status: { $in: ["placed", "accepted", "preparing", "ready_for_rider", "rider_assigned", "picked_up", "return_requested"] } }),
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
    SellerPayoutRequest.aggregate([
      { $match: { status: { $in: ["pending", "approved"] }, active: true } },
      { $group: { _id: null, amount: { $sum: "$amount" }, count: { $sum: 1 } } },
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
    activeOrders,
    pendingPayouts: Number(pendingPayouts[0]?.amount || 0),
    pendingPayoutRequests: Number(pendingPayouts[0]?.count || 0),
    openComplaints: complaints,
    revenue: { amount: Number(summary.amount || 0), count: summary.count },
    totalEarning,
    todayEarning,
    actualEarning,
    profit,
  });
};

const getAdminPermissionProfile = (req, res) => {
  const isOwner = req.user.isPlatformOwner === true;
  const level = req.user.adminAccessLevel || "manage";
  return res.json({
    adminId: String(req.user._id),
    level: isOwner ? "sensitive" : level,
    isPlatformOwner: isOwner,
    permissions: {
      view: true,
      manage: isOwner || ["manage", "sensitive"].includes(level),
      sensitive: isOwner || level === "sensitive",
    },
  });
};

const ADMIN_ORDER_TRANSITIONS = Object.freeze({
  placed: ["accepted"],
  accepted: ["preparing"],
  preparing: ["ready_for_rider"],
});

const updateAdminOrderStatus = async (req, res) => {
  const { orderId } = req.params;
  if (!findByIdOrBadRequest(orderId, "order", res)) return;
  const { status } = req.body || {};
  const reason = String(req.body?.reason || "").trim();
  if (reason.length < 5 || reason.length > 500) {
    return res.status(400).json({ message: "Provide a status-change reason between 5 and 500 characters." });
  }

  const order = await orderModel.findById(orderId).select("status userId shopId");
  if (!order) return res.status(404).json({ message: "Order not found." });
  if (!ADMIN_ORDER_TRANSITIONS[order.status]?.includes(status)) {
    return res.status(409).json({ message: `Order status cannot move from ${order.status} to ${status}.` });
  }

  const updatedOrder = await orderModel.findOneAndUpdate(
    { _id: orderId, status: order.status },
    { $set: { status } },
    { new: true, runValidators: true },
  );
  if (!updatedOrder) return res.status(409).json({ message: "Order changed before the status update. Refresh and retry." });

  await orderStatusHistoryModel.create({
    orderId,
    oldStatus: order.status,
    newStatus: status,
    changedBy: req.user._id,
    changedByRole: "admin",
    reason,
  });
  await logActivity(req, "update_status", "order", orderId, reason, null, {
    oldValue: { status: order.status },
    newValue: { status },
  });
  emitRealtimeEvent({
    event: "order:updated",
    room: `user:${order.userId}`,
    payload: { orderId: String(orderId), status },
  });
  return res.json({ message: "Order status updated.", order: updatedOrder });
};

const getAdminOrderStatusHistory = async (req, res) => {
  const { orderId } = req.params;
  if (!findByIdOrBadRequest(orderId, "order", res)) return;
  const history = await orderStatusHistoryModel.find({ orderId })
    .populate("changedBy", "fullName phone role")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return res.json({ history });
};

const getAdminAccounts = async (req, res) => {
  const admins = await userModel.find({ role: "admin" })
    .select("fullName phone email adminAccessLevel isPlatformOwner createdAt")
    .sort({ createdAt: 1 })
    .lean();
  return res.json({
    admins: admins.map((admin) => ({
      ...admin,
      adminAccessLevel: admin.isPlatformOwner ? "sensitive" : admin.adminAccessLevel || "manage",
    })),
  });
};

const updateAdminAccessLevel = async (req, res) => {
  const { adminId } = req.params;
  if (!findByIdOrBadRequest(adminId, "admin", res)) return;
  const { level } = req.body || {};
  const reason = String(req.body?.reason || "").trim();
  if (!["view", "manage", "sensitive"].includes(level)) {
    return res.status(400).json({ message: "Choose a valid admin access level." });
  }
  if (reason.length < 5 || reason.length > 500) {
    return res.status(400).json({ message: "Provide a reason between 5 and 500 characters." });
  }
  if (String(req.user._id) === adminId) {
    return res.status(400).json({ message: "You cannot change your own admin access level." });
  }

  const admin = await userModel.findOne({ _id: adminId, role: "admin" }).select("adminAccessLevel isPlatformOwner");
  if (!admin) return res.status(404).json({ message: "Admin account not found." });
  if (admin.isPlatformOwner) {
    return res.status(400).json({ message: "Platform owner access can only be changed through database provisioning." });
  }

  const oldLevel = admin.adminAccessLevel || "manage";
  if (oldLevel === level) return res.status(400).json({ message: "The admin already has this access level." });
  admin.adminAccessLevel = level;
  await admin.save();
  await logActivity(req, "change_admin_access_level", "admin", adminId, reason, null, {
    oldValue: { level: oldLevel },
    newValue: { level },
  });

  return res.json({ message: "Admin access level updated.", adminId, level });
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
  const complaint = await complaintModel.findById(req.params.complaintId).select("status adminReply");
  if (!complaint) return res.status(404).json({ message: "Complaint not found" });
  const result = await complaintModel.updateOne({ _id: req.params.complaintId }, { $set: { status, adminReply: adminReply || null, resolvedBy: ["resolved", "rejected"].includes(status) ? req.user._id : null, resolvedAt: ["resolved", "rejected"].includes(status) ? new Date() : null } });
  if (!result.matchedCount) return res.status(404).json({ message: "Complaint not found" });
  await logActivity(req, "update_status", "complaint", req.params.complaintId, adminReply || null, null, {
    oldValue: { status: complaint.status },
    newValue: { status },
  });
  res.json({ message: "Complaint updated successfully" });
};

const getActivityLogs = async (req, res) => {
  const logs = await adminActivityModel.find().populate("adminId", "phone role").sort({ createdAt: -1 }).limit(200).lean();
  const canViewSensitiveAuditValues = req.user.isPlatformOwner === true || req.user.adminAccessLevel === "sensitive";
  res.json({
    count: logs.length,
    logs: canViewSensitiveAuditValues ? logs : logs.map((log) => ({
      ...log,
      oldValue: redactAuditValue(log.oldValue),
      newValue: redactAuditValue(log.newValue),
    })),
  });
};

const unverifyRider = async (req, res) => {
  const { riderId } = req.params;
  if (!findByIdOrBadRequest(riderId, "rider", res)) return;
  const rider = await riderModel.findById(riderId).select("verificationStatus isVerified");
  if (!rider) return res.status(404).json({ message: "Rider not found" });

  const result = await riderModel.updateOne(
    { _id: riderId },
    { $set: { isVerified: false, verificationStatus: "pending", updatedAt: new Date() } },
  );

  if (result.matchedCount === 0) return res.status(404).json({ message: "Rider not found" });
  await logActivity(req, "unverify", "rider", riderId, null, null, {
    oldValue: { verificationStatus: rider.verificationStatus, isVerified: rider.isVerified },
    newValue: { verificationStatus: "pending", isVerified: false },
  });
  res.json({ message: "Rider unverified successfully" });
};

const getRiderDetails = async (req, res) => {
  const { riderId } = req.params;

  if (!findByIdOrBadRequest(riderId, "rider", res)) return;

  const rider = await riderModel.findById(riderId).lean();
  if (!rider) return res.status(404).json({ message: "Rider not found" });

  return res.json({ rider: redactRiderSensitiveData(rider) });
};

const getRiderVerificationDocuments = async (req, res) => {
  const { riderId } = req.params;
  if (!findByIdOrBadRequest(riderId, "rider", res)) return;
  const rider = await riderModel.findById(riderId)
    .select("aadharNumber aadharImage drivingLicenseNumber")
    .lean();
  if (!rider) return res.status(404).json({ message: "Rider not found" });
  await logActivity(req, "view_verification_documents", "rider", riderId);
  return res.json({
    documents: {
      aadharNumber: rider.aadharNumber,
      aadharImage: rider.aadharImage,
      drivingLicenseNumber: rider.drivingLicenseNumber,
    },
  });
};

module.exports = {
  getOverview,
  getAdminPermissionProfile,
  updateAdminOrderStatus,
  getAdminOrderStatusHistory,
  getAdminAccounts,
  updateAdminAccessLevel,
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
  getRejectedShops,
  getVerifiedShops,
  getShopDetails,
  getShopVerificationDocuments,
  reviewMedicineCompliance,
  verifyShop,
  rejectShop,
  suspendShop,
  unverifyShop,
  getPendingRiders,
  getRejectedRiders,
  getVerifiedRiders,
  getRiderDetails,
  getRiderVerificationDocuments,
  verifyRider,
  rejectRider,
  suspendRider,
  unverifyRider,
};
