const SHOP_TYPES = ["groceries", "restaurants", "fashion", "medicine", "electronics", "services"];

const isNonEmpty = (value) => typeof value === "string" && value.trim().length > 0;
const isArray = (value) =>
  Array.isArray(value) && value.length > 0 &&
  value.every((item) => typeof item === "string" && item.trim().length > 0);
const isBoolean = (value) => typeof value === "boolean";
const isFiniteNumber = (value) =>
  value !== "" && value !== null && value !== undefined && Number.isFinite(Number(value));

const requiredByType = {
  groceries: {
    strings: ["subcategory", "productType", "weight", "unit", "brand", "storageInstructions"],
    numbers: ["mrp", "discount", "stockQuantity"],
    booleans: ["organic"],
  },
  restaurants: {
    strings: ["portionSize", "spiceLevel"],
    numbers: ["preparationTime"],
    arrays: ["ingredients", "customizations", "addOns"],
    booleans: ["isVeg", "isAvailable"],
  },
  fashion: {
    strings: ["brand", "material", "gender"],
    arrays: ["availableSizes", "availableColours"],
    numbers: ["mrp", "discount"],
  },
  medicine: {
    strings: ["manufacturer", "composition", "dosageForm", "strength", "packSize", "batchNumber", "expiryDate", "drugSchedule"],
    numbers: ["mrp"],
    booleans: ["prescriptionRequired"],
  },
  electronics: {
    strings: ["brand", "modelNumber", "colour", "warranty"],
    numbers: ["mrp", "discount", "stockQuantity"],
    arrays: ["includedAccessories"],
    objects: ["technicalSpecifications"],
  },
  services: {
    strings: ["pricingType", "duration", "serviceArea", "bookingRequirements"],
    numbers: ["serviceRadius", "visitCharges"],
    booleans: ["homeVisitAvailable"],
    arrays: ["availableDays", "availableTimeSlots"],
  },
};

const validateListing = ({ shopType, body, images, publish }) => {
  if (!SHOP_TYPES.includes(shopType)) return "Unsupported shop type";
  if (!isNonEmpty(body.name)) return "Name is required";
  if (!isNonEmpty(body.description)) return "Description is required";
  if (!isNonEmpty(body.category)) return "Category is required";
  if (!Array.isArray(images) || images.length === 0) return "At least one image is required";
  if (images.length > 8) return "A maximum of 8 images is allowed";
  if (images.some((image) =>
    !["image/png", "image/jpeg", "image/webp"].includes(image.mimetype) ||
    image.size > 5 * 1024 * 1024
  )) return "Images must be PNG, JPG, or WEBP files no larger than 5 MB";

  const data = body.categoryData;
  if (!data || typeof data !== "object" || Array.isArray(data)) return "Category-specific listing data is required";
  const requirements = requiredByType[shopType];
  for (const key of requirements.strings || []) {
    if (!isNonEmpty(data[key])) return `${key} is required`;
  }
  for (const key of requirements.numbers || []) {
    if (!isFiniteNumber(data[key]) || Number(data[key]) < 0) return `${key} must be a non-negative number`;
  }
  for (const key of requirements.arrays || []) {
    if (!isArray(data[key])) return `${key} must contain at least one value`;
  }
  for (const key of requirements.booleans || []) {
    if (!isBoolean(data[key])) return `${key} must be true or false`;
  }
  for (const key of requirements.objects || []) {
    if (!data[key] || typeof data[key] !== "object" || Array.isArray(data[key]) || Object.keys(data[key]).length === 0) {
      return `${key} must be a non-empty object`;
    }
  }

  if (shopType === "groceries" || shopType === "fashion" || shopType === "medicine" || shopType === "electronics") {
    if (!isFiniteNumber(body.price) || Number(body.price) <= 0) return "Selling price must be greater than zero";
    if (Number(data.mrp) <= 0 || Number(body.price) > Number(data.mrp)) return "MRP must be greater than or equal to the selling price";
    if (Number(data.discount) < 0 || Number(data.discount) > 100) return "Discount must be between 0 and 100";
    if (shopType !== "medicine") {
      const actualDiscount = ((Number(data.mrp) - Number(body.price)) / Number(data.mrp)) * 100;
      if (Math.abs(actualDiscount - Number(data.discount)) > 1) return "Discount must match the MRP and selling price";
    }
  }
  if (shopType === "restaurants" && (!isFiniteNumber(body.price) || Number(body.price) <= 0)) {
    return "Price must be greater than zero";
  }
  if (shopType === "restaurants" && Number(data.preparationTime) <= 0) return "Preparation time must be greater than zero";
  if (
    (shopType === "groceries" || shopType === "electronics") &&
    !Number.isInteger(Number(data.stockQuantity))
  ) return "Stock quantity must be a whole number";
  if (shopType === "services") {
    if (!["fixed", "hourly", "quote"].includes(data.pricingType)) return "Pricing type must be fixed, hourly, or quote";
    if (data.pricingType !== "quote" && (!isFiniteNumber(body.price) || Number(body.price) <= 0)) return "Service price must be greater than zero";
    if (!isFiniteNumber(data.serviceRadius) || Number(data.serviceRadius) < 0 || !isFiniteNumber(data.visitCharges) || Number(data.visitCharges) < 0) {
      return "Service radius and visit charges must be non-negative numbers";
    }
  }
  if (shopType === "fashion") {
    if (!Array.isArray(data.variants) || data.variants.length === 0) return "variants must contain at least one size-colour variant";
    const invalidVariant = data.variants.some((variant) =>
      !variant || !isNonEmpty(variant.size) || !isNonEmpty(variant.colour) ||
      !isNonEmpty(variant.sku) || !isFiniteNumber(variant.price) ||
      !isFiniteNumber(variant.mrp) || Number(variant.price) <= 0 ||
      Number(variant.mrp) < Number(variant.price) ||
      !isFiniteNumber(variant.stock) ||
      Number(variant.stock) < 0 || !Number.isInteger(Number(variant.stock))
    );
    if (invalidVariant) return "Each size-colour variant requires a size, colour, unique SKU, valid price, MRP, and non-negative stock";
    const skus = data.variants.map((variant) => variant.sku.trim().toLowerCase());
    if (new Set(skus).size !== skus.length) return "Variant SKUs must be unique";
    if (data.variants.some((variant) => !data.availableSizes.includes(variant.size) || !data.availableColours.includes(variant.colour))) {
      return "Every variant size and colour must be included in the available options";
    }
  }
  if (shopType === "medicine") {
    if (!["OTC", "Schedule H", "Schedule H1"].includes(data.drugSchedule)) {
      return "Unsupported medicine schedule; Schedule X and unclassified medicines cannot be listed";
    }
    if (data.drugSchedule !== "OTC" && data.prescriptionRequired !== true) {
      return "Schedule H and Schedule H1 medicines must be marked prescription-required";
    }
    const expiry = new Date(data.expiryDate);
    if (!isNonEmpty(data.expiryDate) || Number.isNaN(expiry.getTime()) || expiry <= new Date()) {
      return "Medicine expiry date must be valid and in the future";
    }
  }
  if (shopType === "groceries" && data.expiryDate) {
    const expiry = new Date(data.expiryDate);
    if (Number.isNaN(expiry.getTime()) || expiry <= new Date()) return "Expiry date must be valid and in the future";
  }
  if (!["draft", "published"].includes(body.status)) return "Choose draft or published status";
  if (publish && body.status !== "published") return "Invalid listing status";
  return null;
};

module.exports = { validateListing, SHOP_TYPES };
