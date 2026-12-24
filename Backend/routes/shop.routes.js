const express = require("express")
const { isAuth, isSeller, isAdmin } = require("../middlewares/auth.middleware")
const { requireVerifiedShop } = require("../middlewares/verifiedShop.middleware")
const uploadFile = require("../middlewares/multer.middleware")
const {
  CreateShop,
  updateStatusShop,
  updateShop,
  getNearByShop,
  fetchSingleShop,
  getMyShop,
  getMySellerBalance,
  saveMySellerPayoutDetails,
  requestMySellerPayout,
  verifyShop,
  submitMedicineCompliance,
} = require("../controllers/shop.controller")

const router = express()

router.post(
  "/create-shop",
  isAuth,
  isSeller,
  uploadFile.fields([
    { name: "image", maxCount: 1 },
    { name: "aadharImage", maxCount: 1 },
  ]),
  CreateShop,
)
router.put(
  "/edit/:shopId",
  isAuth,
  isSeller,
  requireVerifiedShop,
  uploadFile.fields([
    { name: "image", maxCount: 1 },
    { name: "aadharImage", maxCount: 1 },
  ]),
  updateShop,
)
router.put("/update-shop-status/:shopId", isAuth, isSeller, requireVerifiedShop, updateStatusShop)
router.put("/verify/:shopId", isAuth, isAdmin, verifyShop)
router.get("/get-nearby-shops", isAuth, getNearByShop)
router.get("/getAll/:id", isAuth, fetchSingleShop)
router.get("/my-shop", isAuth, getMyShop);
router.put("/medicine-compliance", isAuth, isSeller, requireVerifiedShop, uploadFile.single("licenseDocument"), submitMedicineCompliance);
router.get("/my-balance", isAuth, isSeller, requireVerifiedShop, getMySellerBalance);
router.post("/payout-details", isAuth, isSeller, requireVerifiedShop, saveMySellerPayoutDetails);
router.post("/payout-requests", isAuth, isSeller, requireVerifiedShop, requestMySellerPayout);

module.exports = router