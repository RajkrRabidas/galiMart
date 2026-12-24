const { Types } = require("mongoose");
const userModel = require("../models/user.model");
const userDetailsModel = require("../models/userDetails.model");
const orderModel = require("../models/order");
const complaintModel = require("../models/complaint.model");
const adminActivityModel = require("../models/adminActivity.model");

const getAdminUserDetails = async (req, res) => {
  const { userId } = req.params;
  if (!Types.ObjectId.isValid(userId)) return res.status(400).json({ message: "Invalid user id." });
  const user = await userModel.findById(userId)
    .select("fullName phone email role isBlocked isDeleted createdAt lastLogin")
    .lean();
  if (!user) return res.status(404).json({ message: "User not found." });

  const [addresses, orders, complaints] = await Promise.all([
    userDetailsModel.find({ userId: String(user._id) }).sort({ isDefault: -1, createdAt: -1 }).lean(),
    orderModel.find({ userId: String(user._id) }).sort({ createdAt: -1 }).limit(50).lean(),
    complaintModel.find({ raisedBy: user._id }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  return res.json({ user, addresses, orders, complaints });
};

const updateAdminUserProfile = async (req, res) => {
  const { userId } = req.params;
  if (!Types.ObjectId.isValid(userId)) return res.status(400).json({ message: "Invalid user id." });
  const reason = String(req.body?.reason || "").trim();
  if (reason.length < 5 || reason.length > 500) {
    return res.status(400).json({ message: "Provide an edit reason between 5 and 500 characters." });
  }

  const updates = {};
  const oldValue = {};
  const newValue = {};
  if (Object.prototype.hasOwnProperty.call(req.body || {}, "fullName")) {
    const fullName = String(req.body.fullName || "").trim();
    if (!fullName || fullName.length > 100) return res.status(400).json({ message: "Name must be between 1 and 100 characters." });
    updates.fullName = fullName;
    newValue.fullName = fullName;
  }
  if (Object.prototype.hasOwnProperty.call(req.body || {}, "email")) {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    updates.email = email || null;
    newValue.email = email || null;
  }
  if (Object.prototype.hasOwnProperty.call(req.body || {}, "phone")) {
    const phone = userModel.normalizePhone(req.body.phone);
    if (!/^\d{10}$/.test(phone)) return res.status(400).json({ message: "Enter a valid 10-digit phone number." });
    updates.phone = phone;
    newValue.phone = phone;
  }
  if (!Object.keys(updates).length) return res.status(400).json({ message: "No editable user profile fields were provided." });

  const user = await userModel.findById(userId).select("fullName email phone role");
  if (!user) return res.status(404).json({ message: "User not found." });
  if (user.role === "admin") return res.status(403).json({ message: "Admin profile details cannot be edited through user management." });
  for (const field of Object.keys(updates)) oldValue[field] = user[field] ?? null;

  try {
    const updatedUser = await userModel.findByIdAndUpdate(
      userId,
      { $set: updates },
      { new: true, runValidators: true },
    ).select("fullName phone email role isBlocked isDeleted");
    if (!updatedUser) return res.status(404).json({ message: "User not found." });

    await adminActivityModel.create({
      adminId: req.user._id,
      action: "update_profile",
      entityType: "user",
      entityId: userId,
      reason,
      oldValue,
      newValue,
    });
    return res.json({ message: "User profile updated.", user: updatedUser });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: "That phone number or email is already in use." });
    throw error;
  }
};

module.exports = { getAdminUserDetails, updateAdminUserProfile };
