const mongoose = require("mongoose");

const orderStatusHistorySchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    oldStatus: { type: String, required: true },
    newStatus: { type: String, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    changedByRole: { type: String, required: true },
    reason: { type: String, trim: true, required: true, maxlength: 500 },
  },
  { timestamps: true },
);

orderStatusHistorySchema.index({ orderId: 1, createdAt: -1 });

module.exports = mongoose.model("OrderStatusHistory", orderStatusHistorySchema);
