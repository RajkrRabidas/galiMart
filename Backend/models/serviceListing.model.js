const mongoose = require("mongoose");

const serviceListingSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  price: { type: Number, min: 0, default: 0 },
  image: { type: String, required: true },
  images: { type: [String], default: [] },
  shopId: { type: mongoose.Schema.Types.ObjectId, ref: "Shop", required: true, index: true },
  shopType: { type: String, enum: ["services"], required: true },
  status: { type: String, enum: ["draft", "published"], default: "published", index: true },
  moderationStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "approved", index: true },
  isVisible: { type: Boolean, default: true, index: true },
  isAvailable: { type: Boolean, default: true },
  categoryData: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: true });

module.exports = mongoose.model("ServiceListing", serviceListingSchema);
