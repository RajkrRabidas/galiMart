const shopModel = require("../models/shop.model");
const shopMenuModel = require("../models/shopMenu.model");
const serviceListingModel = require("../models/serviceListing.model");
const orderModel = require("../models/order");
const uploadCloudinary = require("../utils/cloudinary");
const { validateListing } = require("../utils/listingValidation");

const parseCategoryData = (value) => {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const getListingShop = async (userId) => shopModel.findOne({ ownerId: userId });

const medicineListingsAllowed = (shop) => shop.shopType !== "medicine" || (
  shop.medicineCompliance?.status === "verified" &&
  shop.medicineCompliance.licenseExpiry &&
  new Date(shop.medicineCompliance.licenseExpiry) > new Date() &&
  shop.medicineCompliance.licenseDocument &&
  shop.medicineCompliance.pharmacistRegistrationNumber
);

const addMenuItem = async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const shop = await getListingShop(req.user._id);
  if (!shop) {
    return res.status(404).json({ message: "Shop not found" });
  }

  if (shop.status === "suspended") {
    return res.status(403).json({ message: "Suspended shops cannot create listings" });
  }
  if (shop.isVerified !== true || shop.status !== "approved") {
    return res.status(403).json({ message: "Your shop must be verified before creating listings" });
  }

  const categoryData = parseCategoryData(req.body.categoryData);
  const files = req.files?.images || req.files?.image || (req.file ? [req.file] : []);
  const status = req.body.status === "draft" ? "draft" : req.body.status === "published" ? "published" : "";
  const error = validateListing({
    shopType: shop.shopType,
    body: { ...req.body, categoryData, status },
    images: files,
    publish: status === "published",
  });
  if (error) return res.status(400).json({ message: error });

  if (!medicineListingsAllowed(shop)) return res.status(403).json({ message: "A current, admin-verified pharmacy licence and pharmacist registration are required before listing medicines" });

  const images = await Promise.all(files.map(uploadCloudinary));
  const common = {
    name: req.body.name.trim(),
    description: req.body.description.trim(),
    image: images[0],
    images,
    price: Number(req.body.price || 0),
    shopId: shop._id,
    shopType: shop.shopType,
    category: req.body.category.trim(),
    categoryData,
    status,
    isAvailable: status === "published" && (shop.shopType !== "restaurants" || categoryData.isAvailable),
  };
  if (shop.shopType === "fashion") {
    common.stock = categoryData.variants.reduce((total, variant) => total + Number(variant.stock), 0);
    common.price = Number(categoryData.variants[0].price);
  } else if (shop.shopType === "groceries" || shop.shopType === "electronics") {
    common.stock = Number(categoryData.stockQuantity);
  }

  const listing = shop.shopType === "services"
    ? await serviceListingModel.create(common)
    : await shopMenuModel.create(common);
  return res.status(201).json({
    message: status === "draft" ? "Listing saved as draft" : "Listing published successfully",
    listing,
  });
};

const publishListing = async (req, res) => {
  const shop = await getListingShop(req.user._id);
  if (!shop) return res.status(404).json({ message: "Shop not found" });
  if (shop.isVerified !== true || shop.status !== "approved") {
    return res.status(403).json({ message: "Your shop must be verified before publishing listings" });
  }
  if (!medicineListingsAllowed(shop)) return res.status(403).json({ message: "A current, admin-verified pharmacy licence and pharmacist registration are required before publishing medicines" });
  const { id } = req.params;
  const menuItem = await shopMenuModel.findOne({ _id: id, shopId: shop._id });
  const service = menuItem ? null : await serviceListingModel.findOne({ _id: id, shopId: shop._id });
  const listing = menuItem || service;
  if (!listing) return res.status(404).json({ message: "Listing not found in your shop" });
  listing.status = "published";
  listing.isAvailable = shop.shopType === "restaurants" ? listing.categoryData?.isAvailable === true : true;
  await listing.save();
  return res.json({ message: "Listing published successfully", listing });
};

const updateListing = async (req, res) => {
  const shop = await getListingShop(req.user._id);
  if (!shop) return res.status(404).json({ message: "Shop not found" });
  if (shop.isVerified !== true || shop.status !== "approved") {
    return res.status(403).json({ message: "Your shop must be verified to manage listings" });
  }
  const { id } = req.params;
  const menuItem = await shopMenuModel.findOne({ _id: id, shopId: shop._id });
  const service = menuItem ? null : await serviceListingModel.findOne({ _id: id, shopId: shop._id });
  const listing = menuItem || service;
  if (!listing) return res.status(404).json({ message: "Listing not found in your shop" });

  const categoryData = parseCategoryData(req.body.categoryData);
  let retainedImages;
  try {
    retainedImages = JSON.parse(req.body.retainedImages || JSON.stringify(listing.images?.length ? listing.images : [listing.image]));
  } catch {
    return res.status(400).json({ message: "Invalid retained image list" });
  }
  if (!Array.isArray(retainedImages) || retainedImages.some((url) => typeof url !== "string" || !/^https:\/\//i.test(url))) {
    return res.status(400).json({ message: "Retained images must be valid HTTPS URLs" });
  }
  const files = req.files?.images || [];
  const candidateImages = [
    ...retainedImages.map((url) => ({ url, mimetype: "image/jpeg", size: 0 })),
    ...files,
  ];
  const status = req.body.status === "draft" ? "draft" : "published";
  if (status === "published" && !medicineListingsAllowed(shop)) {
    return res.status(403).json({ message: "A current, admin-verified pharmacy licence is required to publish medicine listings" });
  }
  const validationError = validateListing({
    shopType: shop.shopType,
    body: { ...req.body, categoryData, status },
    images: candidateImages,
    publish: status === "published",
  });
  if (validationError) return res.status(400).json({ message: validationError });

  const uploadedImages = await Promise.all(files.map(uploadCloudinary));
  const images = [...retainedImages, ...uploadedImages];
  listing.name = req.body.name.trim();
  listing.description = req.body.description.trim();
  listing.category = req.body.category.trim();
  listing.price = Number(req.body.price || 0);
  listing.image = images[0];
  listing.images = images;
  listing.categoryData = categoryData;
  listing.status = status;
  listing.isAvailable = status === "published" &&
    (shop.shopType === "restaurants" ? categoryData.isAvailable === true : req.body.isAvailable !== "false");
  if (shop.shopType === "fashion") {
    listing.price = Number(categoryData.variants[0].price);
    listing.stock = categoryData.variants.reduce((total, variant) => total + Number(variant.stock), 0);
  } else if (shop.shopType === "groceries" || shop.shopType === "electronics") {
    listing.stock = Number(categoryData.stockQuantity);
  }
  await listing.save();
  return res.json({ message: "Listing updated successfully", listing });
};

const getAllMenuItems = async (req, res) => {
  const { id: shopId } = req.params;

  if (!shopId) {
    return res.status(400).json({ message: "Shop ID is required" });
  }

  const shop = await shopModel.findById(shopId).select("shopType medicineCompliance isVerified status");
  if (!shop) return res.status(404).json({ message: "Shop not found" });
  if (shop.isVerified !== true || shop.status !== "approved") {
    return res.json({ message: "Shop is not verified", menuItems: [], serviceListings: [] });
  }
  if (shop.shopType === "medicine" && (
    shop.medicineCompliance?.status !== "verified" ||
    !shop.medicineCompliance?.licenseExpiry ||
    new Date(shop.medicineCompliance.licenseExpiry) <= new Date()
  )) {
    return res.json({ message: "Pharmacy licence is not current and verified", menuItems: [], serviceListings: [] });
  }
  const [menuItems, services] = await Promise.all([
    shopMenuModel.find({ shopId, status: { $ne: "draft" }, isVisible: { $ne: false }, moderationStatus: { $ne: "rejected" } }),
    serviceListingModel.find({ shopId, status: { $ne: "draft" }, isVisible: { $ne: false }, moderationStatus: { $ne: "rejected" } }),
  ]);
  res.json({
    message: "Menu items retrieved successfully",
    menuItems,
    serviceListings: services,
  });
};

const getMyListings = async (req, res) => {
  const shop = await shopModel.findOne({ ownerId: req.user._id }).select("_id");
  if (!shop) return res.status(404).json({ message: "Shop not found" });
  const [menuItems, services] = await Promise.all([
    shopMenuModel.find({ shopId: shop._id }),
    serviceListingModel.find({ shopId: shop._id }),
  ]);
  return res.json({ menuItems: [...menuItems, ...services] });
};

const getNearbyBestsellers = async (req, res) => {
  const requestedShopIds = req.query.shopIds;
  const shopIds = typeof requestedShopIds === "string"
    ? requestedShopIds.split(",").map((id) => id.trim()).filter(Boolean)
    : [];

  if (
    shopIds.length === 0 ||
    shopIds.length > 20 ||
    shopIds.some((id) => !/^[a-f\d]{24}$/i.test(id))
  ) {
    return res.status(400).json({ message: "Provide up to 20 valid shop IDs" });
  }

  const bestsellers = await orderModel.aggregate([
    {
      $match: {
        shopId: { $in: shopIds },
        status: { $ne: "cancelled" },
        settlementStatus: { $nin: ["refunded", "partial_refund", "cancelled"] },
        $or: [
          { paymentStatus: "paid" },
          { paymentMethod: "cod", paymentStatus: "pending" },
        ],
      },
    },
    { $unwind: "$items" },
    {
      $match: {
        "items.itemId": { $type: "string" },
        "items.quantity": { $gt: 0 },
      },
    },
    {
      $addFields: {
        "items.productObjectId": {
          $convert: {
            input: "$items.itemId",
            to: "objectId",
            onError: null,
            onNull: null,
          },
        },
      },
    },
    { $match: { "items.productObjectId": { $ne: null } } },
    {
      $group: {
        _id: "$items.productObjectId",
        soldCount: { $sum: "$items.quantity" },
      },
    },
    {
      $lookup: {
        from: shopMenuModel.collection.name,
        localField: "_id",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: "$product" },
    {
      $match: {
        "product.isAvailable": true,
        "product.isVisible": { $ne: false },
        "product.moderationStatus": { $ne: "rejected" },
      },
    },
    {
      $lookup: {
        from: (shopModel.collection && shopModel.collection.name) || "shops",
        localField: "product.shopId",
        foreignField: "_id",
        as: "listingShop",
      },
    },
    { $unwind: "$listingShop" },
    {
      $match: {
        $or: [
          { "listingShop.shopType": { $ne: "medicine" } },
          {
            "listingShop.shopType": "medicine",
            "listingShop.isVerified": true,
            "listingShop.status": "approved",
            "listingShop.medicineCompliance.status": "verified",
            "listingShop.medicineCompliance.licenseExpiry": { $gt: new Date() },
          },
        ],
      },
    },
    { $sort: { soldCount: -1, _id: 1 } },
    { $limit: 8 },
    {
      $replaceRoot: {
        newRoot: {
          $mergeObjects: ["$product", { soldCount: "$soldCount" }],
        },
      },
    },
  ]);

  return res.json({ bestsellers });
};

const deleteMenuItem = async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const { id } = req.params;
  if (!id) {
    return res.status(400).json({ message: "Item ID is required" });
  }

  const item = (await shopMenuModel.findById(id)) || (await serviceListingModel.findById(id));

  if (!item) {
    return res.status(404).json({ message: "no Item found" });
  }

  const shop = await shopModel.findOne({
    _id: item.shopId,
    ownerId: req.user._id,
  });

  if (!shop) {
    return res.status(404).json({ message: "Shop not found" });
  }

  await item.deleteOne()

  res.json({message:"item delete successfully"})
};

const toggleMenuItemAvailable = async (req, res) => {
    if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const { id } = req.params;
  if (!id) {
    return res.status(400).json({ message: "Item ID is required" });
  }

  const item = (await shopMenuModel.findById(id)) || (await serviceListingModel.findById(id));

  if (!item) {
    return res.status(404).json({ message: "no Item found" });
  }

  const shop = await shopModel.findOne({
    _id: item.shopId,
    ownerId: req.user._id,
  });

  if (!shop) {
    return res.status(404).json({ message: "Shop not found" });
  }

  if (shop.shopType === "medicine" && item.isAvailable === false && !medicineListingsAllowed(shop)) {
    return res.status(403).json({ message: "A current, admin-verified pharmacy licence is required to reactivate medicine listings" });
  }

  item.isAvailable = !item.isAvailable
  if (shop.shopType === "restaurants") {
    item.categoryData = { ...item.categoryData, isAvailable: item.isAvailable };
  }

  await item.save()

  res.json({message: `item mark as ${item.isAvailable ? "available":"Unavailable"}, item`})

}



module.exports = {
  addMenuItem,
  getAllMenuItems,
  getMyListings,
  publishListing,
  updateListing,
  getNearbyBestsellers,
  deleteMenuItem,
  toggleMenuItemAvailable
};
