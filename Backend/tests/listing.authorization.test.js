const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const backend = path.resolve(__dirname, "..");
const paths = {
  controller: path.join(backend, "controllers/menuItem.controller.js"),
  shop: path.join(backend, "models/shop.model.js"),
  menu: path.join(backend, "models/shopMenu.model.js"),
  service: path.join(backend, "models/serviceListing.model.js"),
  order: path.join(backend, "models/order.js"),
  cloudinary: path.join(backend, "utils/cloudinary.js"),
};
const previous = Object.fromEntries(Object.entries(paths).map(([key, filename]) => [key, require.cache[filename]]));
let shopResponse;
const shopQueries = [];
let createdService;
let ownedListing;

const mockModule = (filename, exports) => {
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
};
mockModule(paths.shop, {
  findOne: async (filter) => {
    shopQueries.push(filter);
    return shopResponse;
  },
});
mockModule(paths.menu, {
  create: async () => assert.fail("Unverified listing must not be created"),
  findOne: async () => ownedListing,
});
mockModule(paths.service, {
  create: async (listing) => {
    createdService = listing;
    return listing;
  },
  findOne: async () => null,
});
mockModule(paths.order, {});
mockModule(paths.cloudinary, async () => "https://images.example/listing.jpg");
delete require.cache[paths.controller];
const { addMenuItem, publishListing, updateListing } = require(paths.controller);

const response = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});

test("listing creation looks up only the authenticated seller's shop", async () => {
  shopResponse = null;
  const res = response();
  await addMenuItem({ user: { _id: "seller-a" }, body: {} }, res);
  assert.equal(res.statusCode, 404);
  assert.deepEqual(shopQueries.at(-1), { ownerId: "seller-a" });
});

test("unverified shops cannot create even drafts", async () => {
  shopResponse = { _id: "shop-a", ownerId: "seller-a", shopType: "groceries", isVerified: false, status: "pending" };
  const res = response();
  await addMenuItem({ user: { _id: "seller-a" }, body: { status: "draft" } }, res);
  assert.equal(res.statusCode, 403);
  assert.match(res.body.message, /verified/i);
});

test("unverified shops cannot publish saved listings", async () => {
  shopResponse = { _id: "shop-a", ownerId: "seller-a", shopType: "groceries", isVerified: false, status: "pending" };
  const res = response();
  await publishListing({ user: { _id: "seller-a" }, params: { id: "listing-a" } }, res);
  assert.equal(res.statusCode, 403);
});

test("a seller cannot publish a listing owned by another shop", async () => {
  shopResponse = { _id: "shop-a", ownerId: "seller-a", shopType: "groceries", isVerified: true, status: "approved" };
  const res = response();
  await publishListing({ user: { _id: "seller-a" }, params: { id: "listing-b" } }, res);
  assert.equal(res.statusCode, 404);
});

test("a seller cannot edit a listing owned by another shop", async () => {
  shopResponse = { _id: "shop-a", ownerId: "seller-a", shopType: "groceries", isVerified: true, status: "approved" };
  ownedListing = null;
  const res = response();
  await updateListing({
    user: { _id: "seller-a" },
    params: { id: "listing-b" },
    body: {},
  }, res);
  assert.equal(res.statusCode, 404);
  assert.match(res.body.message, /not found/i);
});

test("service listings use the separate service collection and server-owned shop type", async () => {
  shopResponse = { _id: "shop-services", ownerId: "seller-a", shopType: "services", isVerified: true, status: "approved" };
  const res = response();
  await addMenuItem({
    user: { _id: "seller-a" },
    body: {
      shopType: "groceries",
      name: "Electrical repair",
      description: "Home electrical service",
      category: "Electrician",
      price: "50",
      status: "published",
      categoryData: JSON.stringify({
        pricingType: "hourly",
        duration: "1 hour",
        serviceArea: "Central area",
        serviceRadius: 5,
        homeVisitAvailable: true,
        availableDays: ["Monday"],
        availableTimeSlots: ["10:00-11:00"],
        bookingRequirements: "Book a day ahead",
        visitCharges: 0,
      }),
    },
    files: { images: [{ originalname: "service.jpg", mimetype: "image/jpeg", size: 512 }] },
  }, res);
  assert.equal(res.statusCode, 201);
  assert.equal(createdService.shopType, "services");
  assert.equal(createdService.shopId, "shop-services");
  assert.equal(createdService.stock, undefined);
  assert.equal(createdService.categoryData.pricingType, "hourly");
});

test("the server shop type takes precedence over a client-supplied shop type", async () => {
  shopResponse = { _id: "shop-a", ownerId: "seller-a", shopType: "groceries", isVerified: true, status: "approved" };
  const res = response();
  await addMenuItem({
    user: { _id: "seller-a" },
    body: { shopType: "services", name: "Service", description: "Description", category: "Other", price: "10", status: "published", categoryData: JSON.stringify({ pricingType: "fixed" }) },
    files: { images: [{ originalname: "image.jpg", mimetype: "image/jpeg", size: 512 }] },
  }, res);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /subcategory|productType/);
});

test.after(() => {
  delete require.cache[paths.controller];
  for (const [key, filename] of Object.entries(paths)) {
    if (previous[key]) require.cache[filename] = previous[key];
    else delete require.cache[filename];
  }
});
