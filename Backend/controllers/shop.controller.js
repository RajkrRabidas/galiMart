const shopModel = require("../models/shop.model");
const orderModel = require("../models/order");
const { createStoredPayoutDetails, toPublicPayoutDetails } = require("../utils/payoutDetails");
const SellerPayoutRequest = require("../models/sellerPayoutRequest.model");
const { getSellerPayoutBalance } = require("../services/sellerPayouts");
const { payoutAmountToPaise } = require("../utils/sellerPayout");
const uploadCloudinary = require("../utils/cloudinary");
const asyncHandler = require("../utils/asyncHandler");
const jwt = require("jsonwebtoken");
const { getJson, setJson, clearPattern } = require("../services/redis");
const {
  createShopSchema,
  updateShopSchema,
  updateShopStatusSchema,
} = require("../config/zod");
const {
  UNAUTHORIZED,
  INTERNAL_SERVER_ERROR,
  SHOP_ALREADY_EXISTS,
  SHOP_NOT_FOUND,
  INVALID_STATUS,
  MISSING_REQUIRED_FIELDS,
  MISSING_IMAGE,
  MISSING_AADHAAR_IMAGE,
  IMAGE_UPLOAD_FAILED,
  FILE_BUFFER_FAILED,
  SHOP_UPDATED_SUCCESSFULLY,
  SHOP_CREATED_SUCCESSFULLY,
  SHOP_STATUS_UPDATED_SUCCESSFULLY,
  SHOP_VERIFIED_SUCCESSFULLY,
  SHOP_REJECTED_SUCCESSFULLY,
  INVALID_VERIFICATION_ACTION,
  SHOP_NOT_APPROVED,
  PHONE_ALREADY_EXISTS,
  AADHAAR_NUMBER_ALREADY_EXISTS,
} = require("../constants/messages");
const messages = require("../constants/messages");
const { success } = require("zod");
const getMyShop = async (req, res) => {
  try {
    const owner = req.user.id;

    const shop = await shopModel.findOne({
    ownerId: req.user._id,
});
    if (!shop) {
      return res.status(404).json({
        message: "No shop found",
        shop: null,
      });
    }

    return res.status(200).json({
      message: "Shop fetched successfully",
      shop,
    });

  } catch (error) {
    console.error("Get My Shop Error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

const sendError = (res, statusCode, message, details) => {
  return res
    .status(statusCode)
    .json({ success: false, message, ...(details ? { details } : {}) });
};

const sendSuccess = (res, statusCode, message, data) => {
  return res.status(statusCode).json({ success: true, message, data });
};

const getNearbyShopCacheKey = ({ latitude, longitude, radius = 5000, search = "", shopType = "" }) => {
  return `shops:nearby:${Number(latitude)}:${Number(longitude)}:${Number(radius)}:${String(search).trim().toLowerCase()}:${String(shopType).trim().toLowerCase()}`;
};

const CreateShop = asyncHandler(async (req, res) => {
  const user = req.user;

  if (!user) {
    return sendError(res, 401, UNAUTHORIZED);
  }

  const existingShop = await shopModel.findOne({ ownerId: user._id });

  if (existingShop) {
    return sendError(res, 400, SHOP_ALREADY_EXISTS);
  }

  const validation = createShopSchema.safeParse(req.body);

  if (!validation.success) {
    return sendError(
      res,
      400,
      MISSING_REQUIRED_FIELDS,
      validation.error.issues,
    );
  }

  const {
    name,
    description,
    phone,
    latitude,
    longitude,
    formattedAddress,
    aadharNumber,
    shopType,
  } = validation.data;

  if (!formattedAddress || /^selected location/i.test(formattedAddress.trim())) {
    return sendError(res, 400, "A readable formatted shop address is required");
  }

  const imageFile = req.files?.image?.[0];
  const aadharFile = req.files?.aadharImage?.[0];

  if (!imageFile) {
    return sendError(res, 400, MISSING_IMAGE);
  }

  if (!aadharFile) {
    return sendError(res, 400, MISSING_AADHAAR_IMAGE);
  }

  const cloudinaryUrl = await uploadCloudinary(imageFile);
  const aadharImageUrl = await uploadCloudinary(aadharFile);

  if (!cloudinaryUrl || !aadharImageUrl) {
    return sendError(res, 500, IMAGE_UPLOAD_FAILED);
  }

  const existingPhoneShop = await shopModel.findOne({ phone: Number(phone) });
  if (existingPhoneShop) {
    return sendError(res, 400, PHONE_ALREADY_EXISTS);
  }

  const existingAadharShop = await shopModel.findOne({ aadharNumber });
  if (existingAadharShop) {
    return sendError(res, 400, AADHAAR_NUMBER_ALREADY_EXISTS);
  }

  const newShop = await shopModel.create({
    name,
    description,
    image: cloudinaryUrl,
    ownerId: user._id,
    phone: Number(phone),
    aadharNumber,
    aadharImage: aadharImageUrl,
    shopType,
    isOpen: false,
    isVerified: false,
    autoLocation: {
      type: "Point",
      coordinates: [Number(longitude), Number(latitude)],
      formattedAddress: formattedAddress,
    },
  });

  await clearPattern("shops:nearby:*");
  await clearPattern(`shop:owner:${String(user._id)}`);

  return sendSuccess(res, 201, SHOP_CREATED_SUCCESSFULLY, newShop);
});

const fetchMyShop = asyncHandler(async (req, res) => {
  if(!req.user) {
    return sendError(res, 401, UNAUTHORIZED);
  }

  const ownerKey = `shop:owner:${String(req.user._id)}`;
  const cachedShop = await getJson(ownerKey);

  if (cachedShop) {
    return res.json(cachedShop);
  }

  const shop = await shopModel.findOne({ ownerId: req.user._id });

  if (!shop) {
    return sendError(res, 404, SHOP_NOT_FOUND);
  }

  await setJson(ownerKey, shop, 600);

  if(!req.shopId){
    const token = jwt.sign({ user: {...req.user, shopId: shop._id } }, process.env.JWT_SECRET, { expiresIn: '1h' });
  }

  return res.json(shop)
});

const getMySellerBalance = asyncHandler(async (req, res) => {
  if (!req.user) {
    return sendError(res, 401, UNAUTHORIZED);
  }

  const shop = await shopModel
    .findOne({ ownerId: req.user._id })
    .select("_id payoutDetails.method payoutDetails.accountHolderName payoutDetails.accountLast4 payoutDetails.upiIdMasked payoutDetails.updatedAt");
  if (!shop) {
    return sendError(res, 404, SHOP_NOT_FOUND);
  }

  const [summary, activeRequest, payoutRequests] = await Promise.all([
    getSellerPayoutBalance(shop._id),
    SellerPayoutRequest.findOne({ shopId: shop._id, active: true })
      .select("-payoutDetails.encryptedPayload")
      .lean(),
    SellerPayoutRequest.find({ shopId: shop._id })
      .select("-payoutDetails.encryptedPayload")
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
  ]);

  return res.json({
    ...summary,
    payoutEligible: summary.balance > 0,
    payoutDetails: toPublicPayoutDetails(shop.payoutDetails),
    activePayoutRequest: activeRequest,
    payoutRequests,
    payoutMethod: "Manual bank or UPI transfer",
  });
});

const saveMySellerPayoutDetails = asyncHandler(async (req, res) => {
  if (!req.user) {
    return sendError(res, 401, UNAUTHORIZED);
  }

  const shop = await shopModel.findOne({ ownerId: req.user._id });
  if (!shop) {
    return sendError(res, 404, SHOP_NOT_FOUND);
  }

  const summary = await getSellerPayoutBalance(shop._id);
  if (!summary.balance) {
    return sendError(res, 409, "Payout details can be added once your first completed order has an earnings balance.");
  }

  try {
    shop.payoutDetails = createStoredPayoutDetails(req.body);
  } catch (error) {
    return res.status(error.statusCode || 400).json({ message: error.message });
  }
  await shop.save();

  return res.json({
    message: "Payout details saved securely. Transfers will be made manually.",
    payoutDetails: toPublicPayoutDetails(shop.payoutDetails),
  });
});

const requestMySellerPayout = asyncHandler(async (req, res) => {
  if (!req.user) {
    return sendError(res, 401, UNAUTHORIZED);
  }

  const shop = await shopModel
    .findOne({ ownerId: req.user._id })
    .select("+payoutDetails.encryptedPayload");
  if (!shop) {
    return sendError(res, 404, SHOP_NOT_FOUND);
  }

  if (!shop.payoutDetails?.method || !shop.payoutDetails?.encryptedPayload) {
    return sendError(res, 409, "Add payout details before requesting a withdrawal.");
  }

  const existingRequest = await SellerPayoutRequest.findOne({ shopId: shop._id, active: true }).lean();
  if (existingRequest) {
    return sendError(res, 409, "You already have an open payout request. Wait for it to be completed or rejected.");
  }

  let amountPaise;
  try {
    amountPaise = payoutAmountToPaise(req.body?.amount);
  } catch (error) {
    return sendError(res, error.statusCode || 400, error.message);
  }

  const summary = await getSellerPayoutBalance(shop._id);
  if (amountPaise > summary.availablePaise) {
    return sendError(res, 400, `Withdrawal amount exceeds your available balance of ₹${summary.balance.toFixed(2)}.`);
  }

  try {
    const payoutRequest = await SellerPayoutRequest.create({
      shopId: shop._id,
      amount: amountPaise / 100,
      payoutDetails: {
        method: shop.payoutDetails.method,
        accountHolderName: shop.payoutDetails.accountHolderName,
        accountLast4: shop.payoutDetails.accountLast4 || null,
        upiIdMasked: shop.payoutDetails.upiIdMasked || null,
        encryptedPayload: shop.payoutDetails.encryptedPayload,
      },
    });

    return res.status(201).json({
      message: "Payout request submitted. The admin will review and transfer it manually.",
      payoutRequest: {
        _id: payoutRequest._id,
        amount: payoutRequest.amount,
        status: payoutRequest.status,
        payoutDetails: toPublicPayoutDetails(payoutRequest.payoutDetails),
        createdAt: payoutRequest.createdAt,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return sendError(res, 409, "You already have an open payout request. Wait for it to be completed or rejected.");
    }
    throw error;
  }
});

const updateStatusShop = asyncHandler(async (req, res) => {
  const { shopId } = req.params;
  const { status } = req.body;
  const validation = updateShopStatusSchema.safeParse(req.body);

  if (!validation.success) {
    return sendError(res, 400, INVALID_STATUS, validation.error.issues);
  }

  const shop = await shopModel.findOne({ _id: shopId, ownerId: req.user._id });

  if (!shop) {
    return sendError(res, 404, SHOP_NOT_FOUND);
  }

  if (status === true && shop.status !== "approved") {
    return sendError(res, 403, SHOP_NOT_APPROVED);
  }

  const updatedShop = await shopModel.findOneAndUpdate(
    { _id: shopId, ownerId: req.user._id },
    { isOpen: status },
    { returnDocument: 'after' },
  );

  await clearPattern("shops:nearby:*");
  await clearPattern(`shop:owner:${String(req.user._id)}`);

  return sendSuccess(res, 200, SHOP_STATUS_UPDATED_SUCCESSFULLY, updatedShop);
});

const updateShop = asyncHandler(async (req, res) => {
  const { shopId } = req.params;
  const validation = updateShopSchema.safeParse(req.body);

  if (!validation.success) {
    return sendError(
      res,
      400,
      MISSING_REQUIRED_FIELDS,
      validation.error.issues,
    );
  }

  const {
    name,
    description,
    latitude,
    longitude,
    formattedAddress,
  } = validation.data;
  const existingShop = await shopModel.findOne({
    _id: shopId,
    ownerId: req.user._id,
  });

  if (!existingShop) {
    return sendError(res, 404, SHOP_NOT_FOUND);
  }

  const updateData = {};

  if (name !== undefined) {
    updateData.name = name;
  }

  if (description !== undefined) {
    updateData.description = description;
  }

  // handle location update when latitude and longitude provided
  if (latitude !== undefined && longitude !== undefined) {
    updateData.autoLocation = {
      type: 'Point',
      coordinates: [Number(longitude), Number(latitude)],
      formattedAddress: formattedAddress || existingShop.autoLocation?.formattedAddress,
    };
  } else if (formattedAddress !== undefined) {
    updateData['autoLocation.formattedAddress'] = formattedAddress;
  }

  const updatedShop = await shopModel.findOneAndUpdate(
    { _id: shopId, ownerId: req.user._id },
    updateData,
    { returnDocument: 'after' },
  );

  await clearPattern("shops:nearby:*");
  await clearPattern(`shop:owner:${String(req.user._id)}`);

  return sendSuccess(res, 200, SHOP_UPDATED_SUCCESSFULLY, updatedShop);
});

const getNearByShop = asyncHandler(async (req, res) => {
  const { latitude, longitude, radius, search = "", shopType = "" } = req.query;

  if (!latitude || !longitude) {
    return res
      .status(400)
      .json({ message: "Latitude and Longitude are required" });
  }

  const normalizedRadius = Number(radius) || 5000;
  const normalizedShopType = String(shopType).trim().toLowerCase();
  const cacheKey = getNearbyShopCacheKey({ latitude, longitude, radius: normalizedRadius, search, shopType: normalizedShopType });
  const cachedShop = await getJson(cacheKey);

  if (cachedShop) {
    return res.json({ success: true, count: cachedShop.length, shop: cachedShop });
  }

  const query = {
    $or: [
      { isVerified: true },
      { status: "approved" },
    ],
  };

  if (search) {
    query.name = { $regex: search, $options: "i" };
  }

  if (normalizedShopType) {
    query.shopType = normalizedShopType;
  }

  const shop = await shopModel.aggregate([
    {
      $geoNear: {
        near: {
          type: "Point",
          coordinates: [Number(longitude), Number(latitude)],
        },
        distanceField: "distance",
        maxDistance: normalizedRadius,
        spherical: true,
        query,
      },
    },
    { $project: { medicineCompliance: 0 } },
    {
      $sort: {
        isOpen: -1,
        distance: 1,
      },
    },
    {
      $addFields: {
        distanceKm: {
          $round: [{ $divide: ["$distance", 1000] }, 2],
        },
      },
    },
  ]);

  await setJson(cacheKey, shop, 180);

  res.json({ success: true, count: shop.length, shop });
});

const verifyShop = asyncHandler(async (req, res) => {
  const { shopId } = req.params;
  const { action } = req.body;

  if (!["approve", "reject"].includes(action)) {
    return sendError(res, 400, INVALID_VERIFICATION_ACTION);
  }

  const shop = await shopModel.findById(shopId);
  if (!shop) {
    return sendError(res, 404, SHOP_NOT_FOUND);
  }

  const isVerified = action === "approve";
  const status = isVerified ? "approved" : "rejected";

  const updatedShop = await shopModel.findByIdAndUpdate(
    shopId,
    { status, isVerified },
    { returnDocument: 'after' },
  );

  await clearPattern("shops:nearby:*");

  return sendSuccess(
    res,
    200,
    isVerified ? SHOP_VERIFIED_SUCCESSFULLY : SHOP_REJECTED_SUCCESSFULLY,
    updatedShop,
  );
});

const fetchSingleShop = asyncHandler(async (req, res) => {
  const shop = await shopModel.findById(req.params.id).select("-medicineCompliance");

  if (!shop) {
    return res.status(404).json({ message: "Shop not found" });
  }

  res.json({ success: true, shop });
});

const submitMedicineCompliance = asyncHandler(async (req, res) => {
  const shop = await shopModel.findOne({ ownerId: req.user._id });
  if (!shop) return sendError(res, 404, SHOP_NOT_FOUND);
  if (shop.shopType !== "medicine") return sendError(res, 400, "Only medicine shops can submit pharmacy licence information");

  const { licenseType, licenseNumber, licenseState, licenseExpiry, pharmacistRegistrationNumber } = req.body;
  if (!["Form 20", "Form 21", "Form 20 and Form 21"].includes(licenseType)) return sendError(res, 400, "Select a valid retail drug licence type");
  if (!String(licenseNumber || "").trim()) return sendError(res, 400, "Drug licence number is required");
  if (!String(licenseState || "").trim()) return sendError(res, 400, "Licence issuing state or union territory is required");
  if (!String(pharmacistRegistrationNumber || "").trim()) return sendError(res, 400, "Registered pharmacist number is required");
  const expiry = new Date(licenseExpiry);
  if (!licenseExpiry || Number.isNaN(expiry.getTime()) || expiry <= new Date()) return sendError(res, 400, "A current, unexpired drug licence is required");

  const file = req.file;
  if (file && (
    !["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(file.mimetype) ||
    file.size > 10 * 1024 * 1024
  )) return sendError(res, 400, "Licence documents must be PNG, JPG, WEBP, or PDF files no larger than 10 MB");
  let licenseDocument = shop.medicineCompliance?.licenseDocument;
  if (file) licenseDocument = await uploadCloudinary(file);
  if (!licenseDocument) return sendError(res, 400, "Upload a copy of the pharmacy drug licence");

  shop.medicineCompliance = {
    licenseType,
    licenseNumber: String(licenseNumber).trim(),
    licenseState: String(licenseState).trim(),
    licenseExpiry: expiry,
    pharmacistRegistrationNumber: String(pharmacistRegistrationNumber).trim(),
    licenseDocument,
    status: "pending",
    reviewedAt: null,
    reviewedBy: null,
    rejectionReason: null,
  };
  await shop.save();
  await clearPattern(`shop:owner:${String(req.user._id)}`);
  return sendSuccess(res, 200, "Pharmacy licence submitted for admin review", {
    status: shop.medicineCompliance.status,
  });
});

module.exports = {
  CreateShop,
  fetchMyShop,
  updateStatusShop,
  updateShop,
  getNearByShop,
  getMyShop,
  getMySellerBalance,
  saveMySellerPayoutDetails,
  requestMySellerPayout,
  fetchSingleShop,
  verifyShop,
  submitMedicineCompliance,
};
