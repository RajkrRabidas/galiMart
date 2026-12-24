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
  const userPath = require.resolve("../models/user.model");
  const detailsPath = require.resolve("../models/userDetails.model");
  const orderPath = require.resolve("../models/order");
  const complaintPath = require.resolve("../models/complaint.model");
  const activityPath = require.resolve("../models/adminActivity.model");
  const controllerPath = require.resolve("../controllers/adminUser.controller");
  const paths = [userPath, detailsPath, orderPath, complaintPath, activityPath];
  const originals = new Map(paths.map((filename) => [filename, require.cache[filename]]));
  let updated;
  let activity;
  let selectedFields;

  try {
    const user = { _id: "0123456789abcdef01234567", fullName: "Old Name", phone: "9876543210", email: "old@example.test", role: "customer" };
    const userQuery = () => {
      const query = {
        select(fields) {
          selectedFields = fields;
          return query;
        },
        lean() {
          return query;
        },
        then(resolve, reject) {
          return Promise.resolve(user).then(resolve, reject);
        },
      };
      return query;
    };
    require.cache[userPath] = {
      id: userPath,
      filename: userPath,
      loaded: true,
      exports: {
        normalizePhone: (value) => String(value || "").replace(/\D/g, "").replace(/^91/, ""),
        findById: userQuery,
        findByIdAndUpdate: (_id, updateDocument, options) => ({
          select: async (fields) => {
            updated = { updateDocument, options, fields };
            return { ...user, ...updateDocument.$set };
          },
        }),
      },
    };
    const emptyQuery = () => ({
      sort() { return this; },
      limit() { return this; },
      lean: async () => [],
    });
    require.cache[detailsPath] = { id: detailsPath, filename: detailsPath, loaded: true, exports: { find: emptyQuery } };
    require.cache[orderPath] = { id: orderPath, filename: orderPath, loaded: true, exports: { find: emptyQuery } };
    require.cache[complaintPath] = { id: complaintPath, filename: complaintPath, loaded: true, exports: { find: emptyQuery } };
    require.cache[activityPath] = { id: activityPath, filename: activityPath, loaded: true, exports: { create: async (entry) => { activity = entry; } } };
    delete require.cache[controllerPath];
    const { getAdminUserDetails, updateAdminUserProfile } = require("../controllers/adminUser.controller");

    const detailResponse = makeResponse();
    await getAdminUserDetails({ params: { userId: user._id } }, detailResponse);
    assert.strictEqual(detailResponse.statusCode, 200);
    assert.ok(!selectedFields.includes("password"), "user detail projection must not request password fields");
    assert.deepStrictEqual(detailResponse.body.orders, []);

    const updateResponse = makeResponse();
    await updateAdminUserProfile({
      params: { userId: user._id },
      user: { _id: "admin-1" },
      body: { fullName: "New Name", email: "new@example.test", phone: "+91 9876543210", reason: "Customer requested correction" },
    }, updateResponse);
    assert.strictEqual(updateResponse.statusCode, 200);
    assert.deepStrictEqual(updated.updateDocument.$set, { fullName: "New Name", email: "new@example.test", phone: "9876543210" });
    assert.strictEqual(activity.reason, "Customer requested correction");
    assert.deepStrictEqual(activity.oldValue, { fullName: "Old Name", email: "old@example.test", phone: "9876543210" });
    assert.strictEqual(updateResponse.body.user.password, undefined);

    const passwordResponse = makeResponse();
    await updateAdminUserProfile({
      params: { userId: user._id },
      user: { _id: "admin-1" },
      body: { password: "must-not-be-editable", reason: "Trying password changes" },
    }, passwordResponse);
    assert.strictEqual(passwordResponse.statusCode, 400, "passwords must not be editable through admin user management");

    console.log("admin user tests passed");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    for (const [filename, original] of originals) {
      if (original) require.cache[filename] = original;
      else delete require.cache[filename];
    }
    delete require.cache[controllerPath];
  }
})();
