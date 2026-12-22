const test = require("node:test");
const assert = require("node:assert/strict");
const { validateListing } = require("../utils/listingValidation");

const image = { originalname: "photo.jpg", mimetype: "image/jpeg", size: 512 };
const base = { name: "Test listing", description: "Listing description", category: "Category", price: "10", status: "published" };
const commonData = {
  groceries: { subcategory: "Fresh", productType: "Packaged", weight: "1", unit: "kg", mrp: 12, discount: 17, stockQuantity: 3, brand: "Brand", storageInstructions: "Cool place", organic: false },
  restaurants: { isVeg: true, isAvailable: true, preparationTime: 20, portionSize: "Regular", spiceLevel: "Medium", ingredients: ["Rice"], allergens: "None", customizations: ["None"], addOns: ["None"] },
  fashion: { subcategory: "Tops", brand: "Brand", material: "Cotton", gender: "Women", availableSizes: ["M"], availableColours: ["Blue"], variants: [{ size: "M", colour: "Blue", sku: "TOP-M-BL", stock: 5, price: 10, mrp: 20, available: true }], mrp: 20, discount: 50 },
  medicine: { manufacturer: "Maker", composition: "Ingredient", dosageForm: "Tablet", strength: "10mg", packSize: "10 tablets", mrp: 12, batchNumber: "B123", expiryDate: "2099-12-31", drugSchedule: "OTC", prescriptionRequired: false },
  electronics: { brand: "Brand", modelNumber: "Model", technicalSpecifications: { power: "20W" }, colour: "Black", warranty: "1 year", mrp: 12, discount: 17, stockQuantity: 5, includedAccessories: ["Cable"] },
  services: { pricingType: "fixed", duration: "1 hour", serviceArea: "Central area", serviceRadius: 5, homeVisitAvailable: true, availableDays: ["Monday"], availableTimeSlots: ["10:00-11:00"], bookingRequirements: "Book a day ahead", visitCharges: 0 },
};

for (const [shopType, categoryData] of Object.entries(commonData)) {
  test(`validates the ${shopType} listing shape`, () => {
    assert.equal(validateListing({ shopType, body: { ...base, categoryData }, images: [image], publish: true }), null);
  });
}

test("rejects empty prices and discounts outside their valid range", () => {
  const grocery = { ...base, categoryData: { ...commonData.groceries, discount: "" } };
  assert.match(validateListing({ shopType: "groceries", body: grocery, images: [image], publish: true }), /discount/);
  const badPrice = { ...base, price: "", categoryData: commonData.groceries };
  assert.match(validateListing({ shopType: "groceries", body: badPrice, images: [image], publish: true }), /selling price/i);
  const mismatched = { ...base, categoryData: { ...commonData.groceries, discount: 0 } };
  assert.match(validateListing({ shopType: "groceries", body: mismatched, images: [image], publish: true }), /match/i);
});

test("rejects duplicated fashion variant SKUs and missing images", () => {
  const duplicated = {
    ...commonData.fashion,
    variants: [
      { size: "M", colour: "Blue", sku: "same", stock: 1, price: 10, mrp: 20 },
      { size: "M", colour: "Blue", sku: "SAME", stock: 2, price: 10, mrp: 20 },
    ],
  };
  assert.match(validateListing({ shopType: "fashion", body: { ...base, categoryData: duplicated }, images: [image], publish: true }), /unique/);
  assert.match(validateListing({ shopType: "fashion", body: { ...base, categoryData: commonData.fashion }, images: [], publish: true }), /image/);
});

test("allows quote-priced services without a numeric service price", () => {
  const result = validateListing({
    shopType: "services",
    body: { ...base, price: "0", categoryData: { ...commonData.services, pricingType: "quote" } },
    images: [image],
    publish: true,
  });
  assert.equal(result, null);
});

test("rejects unsupported medicine schedules and prescription-required schedule misclassification", () => {
  const unsupported = { ...commonData.medicine, drugSchedule: "Schedule X" };
  assert.match(validateListing({ shopType: "medicine", body: { ...base, categoryData: unsupported }, images: [image], publish: true }), /Schedule X/);
  const missingPrescription = { ...commonData.medicine, drugSchedule: "Schedule H1", prescriptionRequired: false };
  assert.match(validateListing({ shopType: "medicine", body: { ...base, categoryData: missingPrescription }, images: [image], publish: true }), /prescription-required/);
});
