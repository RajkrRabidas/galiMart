const shopModel = require("../models/shop.model");
const adminActivityModel = require("../models/adminActivity.model");
const { Types } = require("mongoose");

const updateShop = async (req, res) => {
  const { shopId } = req.params;
  if (!Types.ObjectId.isValid(shopId)) return res.status(400).json({ message: "Invalid shop id." });
  const reason = String(req.body?.reason || "").trim();
  if (reason.length < 5 || reason.length > 500) {
    return res.status(400).json({ message: "Provide an edit reason between 5 and 500 characters." });
  }

  const updates = {};
  const fields = ["name", "description", "image", "phone", "address", "isOpen"];
  const submittedFields = fields.filter((field) => Object.prototype.hasOwnProperty.call(req.body || {}, field));
  if (!submittedFields.length) return res.status(400).json({ message: "No editable shop fields were provided." });

  for (const field of submittedFields) {
    const value = req.body[field];
    if (field === "name") {
      const name = String(value || "").trim();
      if (!name || name.length > 100) return res.status(400).json({ message: "Shop name must be between 1 and 100 characters." });
      updates.name = name;
    } else if (field === "description") {
      const description = String(value || "").trim();
      if (description.length > 2000) return res.status(400).json({ message: "Shop description cannot exceed 2000 characters." });
      updates.description = description;
    } else if (field === "image") {
      const image = String(value || "").trim();
      if (!image || !/^https?:\/\//i.test(image) || image.length > 2048) {
        return res.status(400).json({ message: "Provide a valid shop image URL." });
      }
      updates.image = image;
    } else if (field === "phone") {
      const phone = String(value || "").replace(/\D/g, "");
      if (!/^\d{10,15}$/.test(phone)) return res.status(400).json({ message: "Enter a valid shop contact number." });
      updates.phone = Number(phone);
    } else if (field === "address") {
      const address = String(value || "").trim();
      if (!address || address.length > 300) return res.status(400).json({ message: "Shop address must be between 1 and 300 characters." });
      updates["autoLocation.formattedAddress"] = address;
    } else if (field === "isOpen") {
      if (typeof value !== "boolean") return res.status(400).json({ message: "Shop availability must be a boolean value." });
      updates.isOpen = value;
    }
  }

  const shop = await shopModel.findById(shopId).lean();
  if (!shop) return res.status(404).json({ message: "Shop not found." });

  const oldValue = {};
  const newValue = {};
  for (const [path, value] of Object.entries(updates)) {
    const field = path.includes(".") ? path.split(".")[1] : path;
    oldValue[field] = path.includes(".")
      ? shop.autoLocation?.formattedAddress ?? null
      : shop[field] ?? null;
    newValue[field] = value;
  }

  const updatedShop = await shopModel.findByIdAndUpdate(
    shopId,
    { $set: updates },
    { new: true, runValidators: true },
  ).lean();
  if (!updatedShop) return res.status(404).json({ message: "Shop not found." });
  delete updatedShop.aadharNumber;
  delete updatedShop.aadharImage;
  delete updatedShop.payoutDetails;
  if (updatedShop.medicineCompliance) {
    delete updatedShop.medicineCompliance.licenseDocument;
    delete updatedShop.medicineCompliance.licenseNumber;
    delete updatedShop.medicineCompliance.pharmacistRegistrationNumber;
  }

  await adminActivityModel.create({
    adminId: req.user._id,
    action: "update",
    entityType: "shop",
    entityId: shopId,
    reason,
    oldValue,
    newValue,
  });
  return res.json({ message: "Shop updated.", shop: updatedShop });
};

module.exports = { updateShop };
