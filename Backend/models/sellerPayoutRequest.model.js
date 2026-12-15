const mongoose = require("mongoose");

const sellerPayoutRequestSchema = new mongoose.Schema(
  {
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: "Shop", required: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ["pending", "approved", "paid", "rejected"],
      default: "pending",
      index: true,
    },
    active: { type: Boolean, default: true },
    payoutDetails: {
      method: { type: String, enum: ["bank", "upi"], required: true },
      accountHolderName: { type: String, required: true },
      accountLast4: { type: String, default: null },
      upiIdMasked: { type: String, default: null },
      encryptedPayload: { type: String, required: true, select: false },
    },
    rejectionReason: { type: String, trim: true, default: null },
    transferReference: { type: String, trim: true, default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true },
);

sellerPayoutRequestSchema.index(
  { shopId: 1 },
  { unique: true, partialFilterExpression: { active: true } },
);

module.exports = mongoose.model("SellerPayoutRequest", sellerPayoutRequestSchema);
