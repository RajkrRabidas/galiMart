const mongoose = require("mongoose");


const cartSchema = new mongoose.Schema({

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    shopId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Shop",
        required: true,
        index: true
    },
    itemId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "MenuItem",
        required: true,
        index: true
    },
    variantId: {
        type: String,
        default: null,
    },
    variantSnapshot: {
        type: mongoose.Schema.Types.Mixed,
        default: null,
    },
    quantity: {
        type: Number,
        default: 1,
        min: 1
    }
})

cartSchema.index(
    { userId: 1, shopId: 1, itemId: 1, variantId: 1 },
    { unique: true, name: "user_shop_item_variant_unique" },
)


const cartModel = mongoose.model("cart", cartSchema)

module.exports = cartModel