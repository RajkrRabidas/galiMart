const assert = require("assert");

const makeResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return body;
  },
});

(async () => {
  const shopPath = require.resolve("../models/shop.model");
  const activityPath = require.resolve("../models/adminActivity.model");
  const controllerPath = require.resolve("../controllers/adminShop.controller");
  const originalShop = require.cache[shopPath];
  const originalActivity = require.cache[activityPath];
  let update;
  let audit;

  try {
    const shop = {
      _id: "0123456789abcdef01234567",
      name: "Old name",
      description: "Original",
      image: "https://example.test/old.jpg",
      phone: 1234567890,
      isOpen: false,
      autoLocation: { formattedAddress: "Old address", coordinates: [77, 28] },
      aadharNumber: "must-not-return",
      aadharImage: "https://example.test/private.jpg",
      payoutDetails: { accountLast4: "1234" },
      medicineCompliance: { licenseDocument: "https://example.test/license.pdf", licenseNumber: "private" },
    };
    const updatedShop = {
      ...shop,
      name: "New name",
      autoLocation: { ...shop.autoLocation, formattedAddress: "New address" },
    };
    require.cache[shopPath] = {
      id: shopPath,
      filename: shopPath,
      loaded: true,
      exports: {
        findById: () => ({ lean: async () => ({ ...shop, autoLocation: { ...shop.autoLocation } }) }),
        findByIdAndUpdate: (_id, updateDocument, options) => {
          update = { updateDocument, options };
          return { lean: async () => ({ ...updatedShop, autoLocation: { ...updatedShop.autoLocation } }) };
        },
      },
    };
    require.cache[activityPath] = {
      id: activityPath,
      filename: activityPath,
      loaded: true,
      exports: { create: async (entry) => { audit = entry; } },
    };
    delete require.cache[controllerPath];
    const { updateShop } = require("../controllers/adminShop.controller");
    const req = {
      params: { shopId: shop._id },
      user: { _id: "admin-1" },
      body: { name: "New name", address: "New address", isOpen: true, reason: "Correcting submitted shop details" },
    };
    const res = makeResponse();
    await updateShop(req, res);

    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(update.updateDocument.$set.name, "New name");
    assert.strictEqual(update.updateDocument.$set["autoLocation.formattedAddress"], "New address");
    assert.strictEqual(update.updateDocument.$set.isOpen, true);
    assert.strictEqual(update.options.runValidators, true);
    assert.strictEqual(audit.reason, req.body.reason);
    assert.deepStrictEqual(audit.oldValue, { name: "Old name", formattedAddress: "Old address", isOpen: false });
    assert.deepStrictEqual(audit.newValue, { name: "New name", formattedAddress: "New address", isOpen: true });
    assert.strictEqual(res.body.shop.aadharNumber, undefined, "sensitive identity fields must not be returned from an edit");
    assert.strictEqual(res.body.shop.payoutDetails, undefined, "payout details must not be returned from an edit");

    const ownerChangeResponse = makeResponse();
    await updateShop({
      ...req,
      body: { ownerId: "another-user", reason: "Changing ownership" },
    }, ownerChangeResponse);
    assert.strictEqual(ownerChangeResponse.statusCode, 400, "ownership must not be editable through the regular shop editor");

    console.log("admin shop edit tests passed");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    if (originalShop) require.cache[shopPath] = originalShop;
    else delete require.cache[shopPath];
    if (originalActivity) require.cache[activityPath] = originalActivity;
    else delete require.cache[activityPath];
    delete require.cache[controllerPath];
  }
})();
