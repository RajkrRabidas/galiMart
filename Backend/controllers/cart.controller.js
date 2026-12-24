const mongoose = require("mongoose");
const cartModel = require("../models/cart.model");
const shopModel = require("../models/shop.model");
const shopMenuModel = require("../models/shopMenu.model");
const asyncHandler = require("../utils/asyncHandler");

const addToCart = asyncHandler(async (req, res) => {
  if (!req.user) {
    return res.status(400).json({ message: "please login" });
  }

  const { shopId, itemId, variantId = null } = req.body;

  if (
    !mongoose.Types.ObjectId.isValid(shopId) ||
    !mongoose.Types.ObjectId.isValid(itemId)
  ) {
    return res.status(400).json({ message: "Invalid shopId or itemId" });
  }

  const shop = await shopModel.findOne({
    _id: shopId,
    isVerified: true,
    status: "approved",
    isOpen: true,
  });
  if (!shop) return res.status(404).json({ message: "Verified open shop not found" });
  const product = await shopMenuModel.findOne({
    _id: itemId,
    shopId,
    isAvailable: true,
    isVisible: { $ne: false },
    moderationStatus: { $ne: "rejected" },
    status: { $ne: "draft" },
  });
  if (!product) return res.status(404).json({ message: "Available product not found in this shop" });

  let variantSnapshot = null;
  if (Array.isArray(product.categoryData?.variants) && product.categoryData.variants.length) {
    variantSnapshot = product.categoryData.variants.find((variant) => String(variant.sku) === String(variantId));
    if (!variantSnapshot) return res.status(400).json({ message: "Choose an available product variant" });
    if (variantSnapshot.available === false || Number(variantSnapshot.stock) < 1) {
      return res.status(400).json({ message: "Selected variant is out of stock" });
    }
  } else if (variantId) {
    return res.status(400).json({ message: "This product does not have selectable variants" });
  } else if (Number.isFinite(product.stock) && product.stock < 1) {
    return res.status(400).json({ message: "Product is out of stock" });
  }

  const cartFromDifferentShop = await cartModel.findOne({
    userId: req.user._id,
    shopId: { $ne: shopId },
  });

  if (cartFromDifferentShop) {
    return res.status(400).json({
      message:
        "You already have items from a different shop in your cart, please clear your cart first",
    });
  }

  const maxStock = variantSnapshot ? Number(variantSnapshot.stock) : product.stock;
  const cartFilter = {
    userId: req.user._id,
    shopId,
    itemId,
    variantId,
  };
  if (Number.isFinite(maxStock)) cartFilter.quantity = { $lt: maxStock };

  let cartItem;
  try {
    cartItem = await cartModel.findOneAndUpdate(
      cartFilter,
      {
        $inc: { quantity: 1 },
        $set: { variantSnapshot },
        $setOnInsert: { userId: req.user._id, shopId, itemId, variantId },
      },
      {
        upsert: true,
        returnDocument: "after",
        setDefaultsOnInsert: true,
      },
    );
  } catch (error) {
    if (Number.isFinite(maxStock) && error?.code === 11000) {
      return res.status(400).json({ message: "Requested quantity exceeds available stock" });
    }
    throw error;
  }
  if (!cartItem) {
    return res.status(400).json({ message: "Requested quantity exceeds available stock" });
  }

  return res.status(200).json({
    success: true,
    message: "Item added to cart successfully",
    cartItem,
  });
});

const fetchMyCart = asyncHandler(async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: "please login" });
  }

  const userId = req.user._id;

  const cartItems = await cartModel
    .find({ userId })
    .populate("itemId")
    .populate("shopId");

  let subTotal = 0;
  let cartLength = 0;
  const responseCart = cartItems.map((cartItem) => {
    const data = cartItem.toObject();
    const item = data.itemId;
    const selectedVariant = data.variantId
      ? item?.categoryData?.variants?.find((variant) => String(variant.sku) === String(data.variantId))
      : null;
    if (selectedVariant) data.variantSnapshot = selectedVariant;
    data.isAvailable = Boolean(
      item &&
      item.isAvailable !== false &&
      item.isVisible !== false &&
      item.moderationStatus !== "rejected" &&
      item.status !== "draft" &&
      (data.variantId ? (
        selectedVariant &&
        selectedVariant.available !== false &&
        Number(selectedVariant.stock) >= 1
      ) : !Number.isFinite(item.stock) || Number(item.stock) >= 1),
    );
    return data;
  });

  for (const cartItem of responseCart) {
    const item = cartItem.itemId;

    subTotal += (cartItem.variantSnapshot?.price ?? item.price) * cartItem.quantity;
    cartLength += cartItem.quantity;
  }

  return res.json({ success: true, cartLength, subTotal, cart: responseCart });
});

const incrementCartItem = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  const { itemId, variantId = null } = req.body;

  if (!userId || !itemId) {
    return res.status(400).json({ message: "Invalid request" });
  }

  const existing = await cartModel.findOne({ userId, itemId, variantId }).populate("itemId");
  if (!existing) return res.status(404).json({ message: "Item not found in cart" });
  const product = existing.itemId;
  const variant = variantId
    ? product?.categoryData?.variants?.find((item) => String(item.sku) === String(variantId))
    : null;
  const maxStock = variant ? Number(variant.stock) : product?.stock;
  if (!product || product.isAvailable === false || product.isVisible === false || product.moderationStatus === "rejected" || (variantId && (!variant || variant.available === false))) {
    return res.status(400).json({ message: "This product variant is no longer available" });
  }
  if (Number.isFinite(maxStock) && existing.quantity >= maxStock) {
    return res.status(400).json({ message: "Requested quantity exceeds available stock" });
  }
  const cartItem = await cartModel.findOneAndUpdate(
    { _id: existing._id, quantity: existing.quantity },
    { $inc: { quantity: 1 } },
    { returnDocument: 'after' },
  );

  if (!cartItem) {
    return res.status(404).json({ message: "Item not Found" });
  }

  res.json({
    message: "Quantity increased",
    cartItem,
  });
});

const decrementCartItem = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  const { itemId, variantId = null } = req.body;

  if (!userId || !itemId) {
    return res.status(400).json({ message: "Invalid request" });
  }

  const cartItem = await cartModel.findOne({ userId, itemId, variantId });

  if (!cartItem) {
    return res.status(404).json({ message: "Item not Found" });
  }

  if (cartItem.quantity === 1) {
    await cartModel.deleteOne({ userId, itemId, variantId });

    return res.json({ message: "Item removed from cart" });
  }

  cartItem.quantity -= 1;

  await cartItem.save();

  res.json({
    message: "Quantity decreased",
    cartItem,
  });
});

const clearCart = asyncHandler(async (req, res) => {

    const userId = req.user?._id

    if(!userId){
        return res.status(401).json({message: "unauthorized"})
    }

    await cartModel.deleteMany({userId})

    res.json({message: "cart cleared successfully"})
});

module.exports = {
  addToCart,
  fetchMyCart,
  incrementCartItem,
  decrementCartItem,
  clearCart
};
