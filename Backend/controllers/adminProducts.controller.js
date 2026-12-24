const { Types } = require("mongoose");
const shopMenuModel = require("../models/shopMenu.model");
const serviceListingModel = require("../models/serviceListing.model");
const adminActivityModel = require("../models/adminActivity.model");

const MODEL_BY_TYPE = {
  product: shopMenuModel,
  service: serviceListingModel,
};
const MAX_IMAGES = 8;
const MAX_STOCK = 1000000;
const MAX_PRICE = 100000000;
const isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const validId = (id) => typeof id === "string" && Types.ObjectId.isValid(id);
const trimmedString = (value, maxLength) =>
  typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLength;
const validMoney = (value, { allowZero = false } = {}) =>
  typeof value === "number" && Number.isFinite(value) &&
  (allowZero ? value >= 0 : value > 0) && value <= MAX_PRICE;
const validStock = (value) =>
  Number.isInteger(value) && value >= 0 && value <= MAX_STOCK;

const findListing = async (id) => {
  const [product, service] = await Promise.all([
    shopMenuModel.findById(id),
    serviceListingModel.findById(id),
  ]);
  return product ? { listing: product, type: "product" } :
    service ? { listing: service, type: "service" } : null;
};

const logMutation = (req, listing, action, reason, oldValue, newValue) =>
  adminActivityModel.create({
    adminId: req.user._id,
    action,
    entityType: "product",
    entityId: String(listing._id),
    reason: reason || null,
    oldValue,
    newValue,
  });

const getProducts = async (req, res) => {
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit = req.query.limit === undefined ? 25 : Number(req.query.limit);
  if (!Number.isInteger(page) || page < 1 || page > 100 ||
      !Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({ message: "Page must be positive and limit must be between 1 and 100" });
  }
  if (req.query.q !== undefined &&
      (typeof req.query.q !== "string" || req.query.q.trim().length > 100)) {
    return res.status(400).json({ message: "Search term must be 100 characters or fewer" });
  }
  if (req.query.shopId !== undefined && !validId(req.query.shopId)) {
    return res.status(400).json({ message: "Invalid shop id" });
  }
  if (req.query.moderationStatus !== undefined &&
      !["pending", "approved", "rejected"].includes(req.query.moderationStatus)) {
    return res.status(400).json({ message: "Invalid moderation status" });
  }
  const type = req.query.type || "all";
  if (!["all", "product", "service"].includes(type)) {
    return res.status(400).json({ message: "Type must be product or service" });
  }

  const filter = {};
  if (req.query.shopId) filter.shopId = req.query.shopId;
  if (req.query.moderationStatus) filter.moderationStatus = req.query.moderationStatus;
  if (req.query.q?.trim()) {
    const escaped = req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { category: { $regex: escaped, $options: "i" } },
      { description: { $regex: escaped, $options: "i" } },
    ];
  }

  const models = type === "all" ? Object.entries(MODEL_BY_TYPE) : [[type, MODEL_BY_TYPE[type]]];
  const results = await Promise.all(models.map(async ([listingType, model]) => {
    const [items, count] = await Promise.all([
      model.find(filter).sort({ updatedAt: -1, _id: -1 }).limit(page * limit).lean(),
      model.countDocuments(filter),
    ]);
    return { items: items.map((item) => ({ ...item, listingType })), count };
  }));
  const products = results.flatMap((result) => result.items)
    .sort((a, b) => {
      const byUpdatedAt = new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
      return byUpdatedAt || String(b._id).localeCompare(String(a._id));
    });
  return res.json({
    products: products.slice((page - 1) * limit, page * limit),
    page,
    limit,
    total: results.reduce((sum, result) => sum + result.count, 0),
  });
};

const updateProduct = async (req, res) => {
  if (!validId(req.params.productId)) return res.status(400).json({ message: "Invalid product id" });
  if (!isPlainObject(req.body)) return res.status(400).json({ message: "A product update object is required" });
  const allowedFields = new Set([
    "name", "category", "images", "description", "stock", "variantStock", "isAvailable", "isVisible", "reason",
  ]);
  if (Object.keys(req.body).some((field) => !allowedFields.has(field))) {
    return res.status(400).json({ message: "Only product content, stock, availability, and visibility can be edited here" });
  }
  const found = await findListing(req.params.productId);
  if (!found) return res.status(404).json({ message: "Product not found" });
  const { listing, type } = found;
  const { reason: rawReason } = req.body;
  if (rawReason !== undefined && (typeof rawReason !== "string" || rawReason.trim().length > 500)) {
    return res.status(400).json({ message: "Reason must be a string of 500 characters or fewer" });
  }
  const reason = typeof rawReason === "string" ? rawReason.trim() : null;
  const oldValue = {};
  const newValue = {};
  const setField = (field, value) => {
    oldValue[field] = listing[field] ?? null;
    newValue[field] = value;
    listing[field] = value;
  };

  if (hasOwn(req.body, "name")) {
    if (!trimmedString(req.body.name, 120)) return res.status(400).json({ message: "Name must be a non-empty string of at most 120 characters" });
    setField("name", req.body.name.trim());
  }
  if (hasOwn(req.body, "category")) {
    if (!trimmedString(req.body.category, 100)) return res.status(400).json({ message: "Category must be a non-empty string of at most 100 characters" });
    setField("category", req.body.category.trim());
  }
  if (hasOwn(req.body, "description")) {
    if (typeof req.body.description !== "string" || req.body.description.length > 5000) {
      return res.status(400).json({ message: "Description must be a string of at most 5000 characters" });
    }
    setField("description", req.body.description.trim());
  }
  if (hasOwn(req.body, "images")) {
    const images = req.body.images;
    if (!Array.isArray(images) || images.length < 1 || images.length > MAX_IMAGES ||
        images.some((url) => !trimmedString(url, 2048) || !/^https:\/\//i.test(url.trim()))) {
      return res.status(400).json({ message: "Images must contain 1 to 8 valid HTTPS URLs" });
    }
    const normalized = images.map((url) => url.trim());
    oldValue.images = listing.images?.length ? [...listing.images] : [listing.image];
    newValue.images = normalized;
    oldValue.image = listing.image;
    newValue.image = normalized[0];
    listing.images = normalized;
    listing.image = normalized[0];
  }
  if (hasOwn(req.body, "isAvailable")) {
    if (typeof req.body.isAvailable !== "boolean") return res.status(400).json({ message: "Availability must be true or false" });
    setField("isAvailable", req.body.isAvailable);
  }
  if (hasOwn(req.body, "isVisible")) {
    if (typeof req.body.isVisible !== "boolean") return res.status(400).json({ message: "Visibility must be true or false" });
    setField("isVisible", req.body.isVisible);
  }
  if (hasOwn(req.body, "stock") && hasOwn(req.body, "variantStock")) {
    return res.status(400).json({ message: "Use either stock or variantStock, not both" });
  }
  if (hasOwn(req.body, "stock")) {
    if (type === "service" || listing.shopType === "fashion" || !validStock(req.body.stock)) {
      return res.status(400).json({ message: "Stock must be a non-negative whole number supported by this listing" });
    }
    oldValue.stock = listing.stock ?? null;
    newValue.stock = req.body.stock;
    listing.stock = req.body.stock;
    if (["groceries", "electronics"].includes(listing.shopType)) {
      const data = { ...(listing.categoryData || {}) };
      oldValue.categoryDataStockQuantity = data.stockQuantity ?? null;
      data.stockQuantity = req.body.stock;
      newValue.categoryDataStockQuantity = req.body.stock;
      listing.categoryData = data;
    }
  }
  if (hasOwn(req.body, "variantStock")) {
    const updates = req.body.variantStock;
    const variants = listing.categoryData?.variants;
    if (type !== "product" || listing.shopType !== "fashion" ||
        !Array.isArray(updates) || updates.length < 1 || updates.length > 100 ||
        !Array.isArray(variants)) {
      return res.status(400).json({ message: "Variant stock updates are supported only for fashion product variants" });
    }
    const seen = new Set();
    const nextVariants = variants.map((variant) => {
      const update = updates.find((entry) => entry && entry.sku === variant.sku);
      if (!update) return variant;
      if (seen.has(update.sku) || !validStock(update.stock)) return null;
      seen.add(update.sku);
      return { ...variant, stock: update.stock };
    });
    if (nextVariants.some((variant) => !variant) || seen.size !== updates.length) {
      return res.status(400).json({ message: "Each variant update must match one existing SKU and contain whole-number stock" });
    }
    oldValue.variantStock = updates.map(({ sku }) => {
      const variant = variants.find((entry) => entry.sku === sku);
      return { sku, stock: variant?.stock };
    });
    newValue.variantStock = updates.map(({ sku, stock }) => ({ sku, stock }));
    listing.categoryData = { ...listing.categoryData, variants: nextVariants };
    const totalStock = nextVariants.reduce((sum, variant) => sum + Number(variant.stock || 0), 0);
    oldValue.stock = listing.stock ?? null;
    newValue.stock = totalStock;
    listing.stock = totalStock;
  }

  if (Object.keys(newValue).length === 0) return res.status(400).json({ message: "No editable product fields were supplied" });
  await listing.save();
  await logMutation(req, listing, "update", reason, oldValue, newValue);
  return res.json({ message: "Product updated successfully", product: listing });
};

const updateProductPricing = async (req, res) => {
  if (!validId(req.params.productId)) return res.status(400).json({ message: "Invalid product id" });
  if (!isPlainObject(req.body)) return res.status(400).json({ message: "A pricing update object is required" });
  const { reason: rawReason, ...pricing } = req.body;
  if (typeof rawReason !== "string" || !rawReason.trim() || rawReason.trim().length > 500) {
    return res.status(400).json({ message: "A reason of 1 to 500 characters is required for pricing changes" });
  }
  const allowed = new Set(["price", "mrp", "discount", "variantPricing"]);
  if (Object.keys(pricing).length === 0 || Object.keys(pricing).some((field) => !allowed.has(field))) {
    return res.status(400).json({ message: "Only price, MRP, discount, or fashion variant pricing may be changed" });
  }
  const found = await findListing(req.params.productId);
  if (!found) return res.status(404).json({ message: "Product not found" });
  const { listing, type } = found;
  const data = { ...(listing.categoryData || {}) };
  const oldValue = {};
  const newValue = {};
  if (listing.shopType === "fashion") {
    if (type !== "product" ||
        Object.keys(pricing).some((field) => !["variantPricing", "discount"].includes(field)) ||
        !Array.isArray(data.variants)) {
      return res.status(400).json({ message: "Fashion pricing must use existing variant SKUs or a valid discount" });
    }
    if (hasOwn(pricing, "variantPricing")) {
      if (!Array.isArray(pricing.variantPricing) || pricing.variantPricing.length < 1 || pricing.variantPricing.length > 100) {
        return res.status(400).json({ message: "One to 100 variant prices may be updated at once" });
      }
      const updates = pricing.variantPricing;
      const seen = new Set();
      const nextVariants = data.variants.map((variant) => {
        const update = updates.find((entry) => entry && entry.sku === variant.sku);
        if (!update) return variant;
        if (seen.has(update.sku) || !validMoney(update.price) || !validMoney(update.mrp) || update.mrp < update.price) return null;
        seen.add(update.sku);
        return { ...variant, price: update.price, mrp: update.mrp };
      });
      if (nextVariants.some((variant) => !variant) || seen.size !== updates.length) {
        return res.status(400).json({ message: "Each variant price must match an existing SKU with valid price and MRP" });
      }
      oldValue.variantPricing = updates.map(({ sku }) => {
        const variant = data.variants.find((entry) => entry.sku === sku);
        return { sku, price: variant?.price, mrp: variant?.mrp };
      });
      newValue.variantPricing = updates.map(({ sku, price, mrp }) => ({ sku, price, mrp }));
      listing.categoryData = { ...data, variants: nextVariants };
      oldValue.price = listing.price;
      listing.price = Number(nextVariants[0].price);
      newValue.price = listing.price;
    }
    if (hasOwn(pricing, "discount")) {
      if (typeof pricing.discount !== "number" || !Number.isFinite(pricing.discount) || pricing.discount < 0 || pricing.discount >= 100) {
        return res.status(400).json({ message: "Discount must be between 0 and 100" });
      }
      oldValue.discount = data.discount ?? null;
      newValue.discount = pricing.discount;
      listing.categoryData = { ...(listing.categoryData || data), discount: pricing.discount };
    }
  } else {
    const hasMoney = hasOwn(pricing, "price");
    const hasMrp = hasOwn(pricing, "mrp");
    const hasDiscount = hasOwn(pricing, "discount");
    const serviceQuote = type === "service" && data.pricingType === "quote";
    if (Object.keys(pricing).some((field) => field === "variantPricing") ||
        (hasMoney && !validMoney(pricing.price, { allowZero: serviceQuote })) ||
        (hasMrp && !validMoney(pricing.mrp)) ||
        (hasDiscount && (typeof pricing.discount !== "number" || !Number.isFinite(pricing.discount) || pricing.discount < 0 || pricing.discount > 100))) {
      return res.status(400).json({ message: "Price, MRP, or discount is outside the allowed range" });
    }
    const nextPrice = hasMoney ? pricing.price : listing.price;
    const nextMrp = hasMrp ? pricing.mrp : data.mrp;
    if (nextMrp !== undefined && nextMrp !== null && nextPrice > nextMrp) {
      return res.status(400).json({ message: "MRP must be greater than or equal to selling price" });
    }
    if (["groceries", "electronics"].includes(listing.shopType) &&
        nextMrp > 0 && (hasMoney || hasMrp || hasDiscount)) {
      const actualDiscount = Math.round(((nextMrp - nextPrice) / nextMrp) * 10000) / 100;
      if (hasDiscount && Math.abs(actualDiscount - pricing.discount) > 1) {
        return res.status(400).json({ message: "Discount must match MRP and selling price" });
      }
      if (!hasDiscount && (hasMoney || hasMrp)) {
        oldValue.discount = data.discount ?? null;
        data.discount = actualDiscount;
        newValue.discount = actualDiscount;
      }
    }
    if (hasMoney) {
      oldValue.price = listing.price;
      newValue.price = pricing.price;
      listing.price = pricing.price;
    }
    if (hasMrp) {
      oldValue.mrp = data.mrp ?? null;
      newValue.mrp = pricing.mrp;
      data.mrp = pricing.mrp;
    }
    if (hasDiscount) {
      oldValue.discount = data.discount ?? null;
      newValue.discount = pricing.discount;
      data.discount = pricing.discount;
    }
    listing.categoryData = data;
  }
  await listing.save();
  await logMutation(req, listing, "pricing_update", rawReason.trim(), oldValue, newValue);
  return res.json({ message: "Product pricing updated successfully", product: listing });
};

const updateProductModeration = async (req, res) => {
  if (!validId(req.params.productId)) return res.status(400).json({ message: "Invalid product id" });
  if (!isPlainObject(req.body) ||
      Object.keys(req.body).some((field) => !["status", "reason"].includes(field)) ||
      !["approved", "rejected"].includes(req.body.status)) {
    return res.status(400).json({ message: "Moderation status must be approved or rejected" });
  }
  const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
  if (req.body.reason !== undefined && (typeof req.body.reason !== "string" || reason.length > 500)) {
    return res.status(400).json({ message: "Reason must be a string of 500 characters or fewer" });
  }
  if (req.body.status === "rejected" && !reason) {
    return res.status(400).json({ message: "A reason is required to reject a product" });
  }
  const found = await findListing(req.params.productId);
  if (!found) return res.status(404).json({ message: "Product not found" });
  const { listing } = found;
  const oldValue = { moderationStatus: listing.moderationStatus || "approved" };
  const newValue = { moderationStatus: req.body.status };
  listing.moderationStatus = req.body.status;
  await listing.save();
  await logMutation(req, listing, req.body.status === "approved" ? "approve" : "reject", reason || null, oldValue, newValue);
  return res.json({ message: `Product ${req.body.status} successfully`, product: listing });
};

module.exports = { getProducts, updateProduct, updateProductPricing, updateProductModeration };
