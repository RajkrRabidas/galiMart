const shopModel = require("../models/shop.model");

const requireVerifiedShop = async (req, res, next) => {
  const shop = await shopModel
    .findOne({ ownerId: req.user._id })
    .select("status isVerified");

  if (!shop) {
    return res.status(404).json({
      success: false,
      message: "Create a shop before using seller features.",
    });
  }

  if (shop.isVerified !== true || shop.status !== "approved") {
    return res.status(403).json({
      success: false,
      code: "SHOP_VERIFICATION_REQUIRED",
      message: "Seller features become available after your shop is verified.",
    });
  }

  return next();
};

const requireVerifiedShopForSeller = async (req, res, next) => {
  if (req.user?.role !== "seller") return next();
  return requireVerifiedShop(req, res, next);
};

module.exports = {
  requireVerifiedShop,
  requireVerifiedShopForSeller,
};
