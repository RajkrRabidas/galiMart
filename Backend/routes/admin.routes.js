const express = require('express');
const router = express.Router();
const controller = require('../controllers/admin.controller');
const shopController = require('../controllers/adminShop.controller');
const userController = require('../controllers/adminUser.controller');
const { cancelOrder } = require('../controllers/order.controller');
const { requireAdminOrderCancellationAuthorization } = require('../middlewares/adminOrderCancellation.middleware');
const productController = require('../controllers/adminProducts.controller');
const { isAdmin, isAuth } = require('../middlewares/auth.middleware');
const {
  requireAdminPermission,
  requirePlatformOwner,
  requireSensitiveActionOtp,
} = require('../middlewares/adminPermissions.middleware');

const view = requireAdminPermission('view');
const manage = requireAdminPermission('manage');
const sensitive = requireAdminPermission('sensitive');
const admin = [isAuth, isAdmin];

router.get('/permissions/me', ...admin, view, controller.getAdminPermissionProfile);
router.get('/permissions/admins', ...admin, view, requirePlatformOwner, controller.getAdminAccounts);
router.patch('/permissions/admins/:adminId', ...admin, sensitive, requirePlatformOwner, requireSensitiveActionOtp, controller.updateAdminAccessLevel);
router.get('/overview', ...admin, view, controller.getOverview);
router.get('/products', ...admin, view, productController.getProducts);
router.patch('/products/:productId', ...admin, manage, productController.updateProduct);
router.patch('/products/:productId/pricing', ...admin, sensitive, requireSensitiveActionOtp, productController.updateProductPricing);
router.patch('/products/:productId/moderation', ...admin, manage, productController.updateProductModeration);
router.get('/users', ...admin, view, controller.getUsers);
router.patch('/users/:userId/status', ...admin, manage, controller.updateUserStatus);
router.get('/users/:userId', ...admin, view, userController.getAdminUserDetails);
router.patch('/users/:userId/profile', ...admin, sensitive, requireSensitiveActionOtp, userController.updateAdminUserProfile);
router.get('/orders', ...admin, view, controller.getOrders);
router.get('/orders/:orderId/status-history', ...admin, view, controller.getAdminOrderStatusHistory);
router.patch('/orders/:orderId/status', ...admin, manage, controller.updateAdminOrderStatus);
router.post('/orders/:orderId/cancel', ...admin, manage, requireAdminOrderCancellationAuthorization, cancelOrder);
router.get('/payouts/manual', ...admin, view, controller.getManualPayoutQueue);
router.get('/payouts/manual/:type/:entityId', ...admin, sensitive, requireSensitiveActionOtp, controller.getManualPayoutDetails);
router.get('/payouts/requests/:requestId/details', ...admin, sensitive, requireSensitiveActionOtp, controller.getManualPayoutRequestDetails);
router.patch('/payouts/requests/:requestId/approve', ...admin, sensitive, requireSensitiveActionOtp, controller.approveSellerPayoutRequest);
router.patch('/payouts/requests/:requestId/reject', ...admin, sensitive, requireSensitiveActionOtp, controller.rejectSellerPayoutRequest);
router.patch('/payouts/requests/:requestId/paid', ...admin, sensitive, requireSensitiveActionOtp, controller.markSellerPayoutRequestPaid);
router.get('/complaints', ...admin, view, controller.getComplaints);
router.patch('/complaints/:complaintId', ...admin, manage, controller.updateComplaint);
router.get('/activity-logs', ...admin, view, controller.getActivityLogs);
router.get('/pending-shops', ...admin, view, controller.getPendingShops);
router.get('/rejected-shops', ...admin, view, controller.getRejectedShops);
router.get('/verified-shops', ...admin, view, controller.getVerifiedShops);
router.get('/shops/:shopId', ...admin, view, controller.getShopDetails);
router.patch('/shops/:shopId', ...admin, manage, shopController.updateShop);
router.get('/shops/:shopId/verification-documents', ...admin, manage, requireSensitiveActionOtp, controller.getShopVerificationDocuments);
router.patch('/shops/:shopId/medicine-compliance', ...admin, manage, controller.reviewMedicineCompliance);
router.post('/verify-shop/:shopId', ...admin, manage, controller.verifyShop);
router.post('/reject-shop/:shopId', ...admin, manage, controller.rejectShop);
router.patch('/shops/:shopId/suspension', ...admin, manage, controller.suspendShop);
router.post('/unverify-shop/:shopId', ...admin, manage, controller.unverifyShop);
router.get('/pending-riders', ...admin, view, controller.getPendingRiders);
router.get('/rejected-riders', ...admin, view, controller.getRejectedRiders);
router.get('/verified-riders', ...admin, view, controller.getVerifiedRiders);
router.get('/riders/:riderId', ...admin, view, controller.getRiderDetails);
router.get('/riders/:riderId/verification-documents', ...admin, manage, requireSensitiveActionOtp, controller.getRiderVerificationDocuments);
router.post('/verify-rider/:riderId', ...admin, manage, controller.verifyRider);
router.post('/reject-rider/:riderId', ...admin, manage, controller.rejectRider);
router.patch('/riders/:riderId/suspension', ...admin, manage, controller.suspendRider);
router.post('/unverify-rider/:riderId', ...admin, manage, controller.unverifyRider);

module.exports = router;