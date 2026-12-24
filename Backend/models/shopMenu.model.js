const mongoose = require("mongoose")

const shopMenuSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
    },
    description: {
        type: String,
        trim: true,
    },
    price: {
        type: Number,
        required: true,
    },
    image: {
        type: String,
        required: true,
    },
    shopId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Shop",
        required: true,
        index: true,
    },
    category: {
        type: String,
        required: true,
    },
    isAvailable: {
        type: Boolean,
        required: true,
    },
    images: {
        type: [String],
        default: function () { return this.image ? [this.image] : []; },
    },
    shopType: {
        type: String,
        enum: ["groceries", "restaurants", "fashion", "medicine", "electronics"],
    },
    status: {
        type: String,
        enum: ["draft", "published"],
        default: "published",
        index: true,
    },
    moderationStatus: {
        type: String,
        enum: ["pending", "approved", "rejected"],
        default: "approved",
        index: true,
    },
    isVisible: {
        type: Boolean,
        default: true,
        index: true,
    },
    stock: {
        type: Number,
        min: 0,
        default: undefined,
    },
    categoryData: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
    },
}, { timestamps: true })

const shopMenuModel = mongoose.model("MenuItem", shopMenuSchema)

module.exports = shopMenuModel