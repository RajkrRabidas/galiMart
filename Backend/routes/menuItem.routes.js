const express = require("express");
const { isAuth, isSeller } = require("../middlewares/auth.middleware");
const uploadFile = require("../middlewares/multer.middleware");
const {
  addMenuItem,
  getAllMenuItems,
  getMyListings,
  publishListing,
  updateListing,
  getNearbyBestsellers,
  deleteMenuItem,
  toggleMenuItemAvailable,
} = require("../controllers/menuItem.controller");

const router = express();

router.post(
  "/new-menu",
  isAuth,
  isSeller,
  uploadFile.fields([
    { name: "images", maxCount: 8 },
    { name: "image", maxCount: 1 },
  ]),
  addMenuItem,
);
router.get("/my-listings", isAuth, isSeller, getMyListings);
router.patch("/publish/:id", isAuth, isSeller, publishListing);
router.put(
  "/:id",
  isAuth,
  isSeller,
  uploadFile.fields([{ name: "images", maxCount: 8 }]),
  updateListing,
);
router.get("/all/:id", getAllMenuItems);
router.get("/bestsellers", isAuth, getNearbyBestsellers);
router.delete("/:id", isAuth, isSeller, deleteMenuItem);
router.put("/status/:id", isAuth, isSeller, toggleMenuItemAvailable);

module.exports = router;
