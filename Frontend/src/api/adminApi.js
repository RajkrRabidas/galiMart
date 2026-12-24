import api from "./axios";

let sensitiveActionToken = "";

const withSensitiveOtp = async (request) => {
  if (!sensitiveActionToken) {
    throw new Error("Verify a fresh OTP before continuing with this sensitive action.");
  }
  const token = sensitiveActionToken;
  sensitiveActionToken = "";
  return request({ headers: { "x-admin-sensitive-token": token } });
};

export const getAdminPermissionProfile = async () => (await api.get("/admin/permissions/me")).data;
export const getAdminAccounts = async () => (await api.get("/admin/permissions/admins")).data;
export const updateAdminAccessLevel = async (adminId, level, reason) =>
  (await api.patch(`/admin/permissions/admins/${adminId}`, { level, reason })).data;
export const requestAdminSensitiveOtp = async () =>
  (await api.post("/auth/admin/sensitive-actions/request-otp")).data;
export const verifyAdminSensitiveOtp = async (otp) => {
  const response = await api.post("/auth/admin/sensitive-actions/verify-otp", { otp });
  sensitiveActionToken = response.data?.sensitiveActionToken || "";
  return response.data;
};
export const clearAdminSensitiveActionToken = () => {
  sensitiveActionToken = "";
};

export const getAdminOverview = async () => (await api.get("/admin/overview")).data;
export const getAdminUsers = async (search = "") => (await api.get("/admin/users", { params: { search } })).data;
export const updateAdminUserStatus = async (id, blocked, reason = "") => (await api.patch(`/admin/users/${id}/status`, { blocked, reason })).data;
export const getAdminUserDetails = async (userId) => (await api.get(`/admin/users/${userId}`)).data;
export const updateAdminUserProfile = async (userId, payload) =>
  (await withSensitiveOtp((config) => api.patch(`/admin/users/${userId}/profile`, payload, config))).data;
export const getAdminOrders = async (params = {}) => (await api.get("/admin/orders", { params })).data;
export const getManualPayoutQueue = async () => (await api.get("/admin/payouts/manual")).data;
export const getManualPayoutDetails = async (type, entityId) => (await withSensitiveOtp((config) => api.get(`/admin/payouts/manual/${type}/${entityId}`, config))).data;
export const getManualPayoutRequestDetails = async (requestId) => (await withSensitiveOtp((config) => api.get(`/admin/payouts/requests/${requestId}/details`, config))).data;
export const approveManualPayoutRequest = async (requestId, reason) =>
  (await withSensitiveOtp((config) => api.patch(`/admin/payouts/requests/${requestId}/approve`, { reason }, config))).data;
export const rejectManualPayoutRequest = async (requestId, reason) =>
  (await withSensitiveOtp((config) => api.patch(`/admin/payouts/requests/${requestId}/reject`, { reason }, config))).data;
export const markManualPayoutRequestPaid = async (requestId, transferReference, reason) =>
  (await withSensitiveOtp((config) => api.patch(`/admin/payouts/requests/${requestId}/paid`, { transferReference, reason }, config))).data;
export const getShopVerificationDocuments = async (shopId) =>
  (await withSensitiveOtp((config) => api.get(`/admin/shops/${shopId}/verification-documents`, config))).data;
export const getRiderVerificationDocuments = async (riderId) =>
  (await withSensitiveOtp((config) => api.get(`/admin/riders/${riderId}/verification-documents`, config))).data;
export const getAdminComplaints = async (status = "") => (await api.get("/admin/complaints", { params: { status } })).data;
export const updateAdminComplaint = async (id, payload) => (await api.patch(`/admin/complaints/${id}`, payload)).data;
export const getAdminActivityLogs = async () => (await api.get("/admin/activity-logs")).data;

export const getPendingShops = async () => {
  const response = await api.get("/admin/pending-shops");
  return response.data;
};

export const getRejectedShops = async () => (await api.get("/admin/rejected-shops")).data;

export const getVerifiedShops = async () => {
  const response = await api.get("/admin/verified-shops");
  return response.data;
};

export const verifyShop = async (shopId, reason = "") => {
  const response = await api.post(`/admin/verify-shop/${shopId}`, { reason });
  return response.data;
};

export const rejectShop = async (shopId, reason) => (await api.post(`/admin/reject-shop/${shopId}`, { reason })).data;
export const suspendShop = async (shopId, suspended, reason = "") => (await api.patch(`/admin/shops/${shopId}/suspension`, { suspended, reason })).data;

export const unverifyShop = async (shopId) => {
  const response = await api.post(`/admin/unverify-shop/${shopId}`);
  return response.data;
};

export const getShopDetails = async (shopId) => {
  const response = await api.get(`/admin/shops/${shopId}`);
  return response.data?.shop;
};
export const updateAdminShop = async (shopId, payload) =>
  (await api.patch(`/admin/shops/${shopId}`, payload)).data;
export const reviewMedicineCompliance = async (shopId, action, reason = "") =>
  (await api.patch(`/admin/shops/${shopId}/medicine-compliance`, { action, reason })).data;

export const getPendingRiders = async () => {
  const response = await api.get("/admin/pending-riders");
  return response.data;
};

export const getRejectedRiders = async () => (await api.get("/admin/rejected-riders")).data;

export const getVerifiedRiders = async () => {
  const response = await api.get("/admin/verified-riders");
  return response.data;
};

export const verifyRider = async (riderId, reason = "") => {
  const response = await api.post(`/admin/verify-rider/${riderId}`, { reason });
  return response.data;
};

export const rejectRider = async (riderId, reason) => (await api.post(`/admin/reject-rider/${riderId}`, { reason })).data;
export const suspendRider = async (riderId, suspended, reason = "") => (await api.patch(`/admin/riders/${riderId}/suspension`, { suspended, reason })).data;

export const unverifyRider = async (riderId) => {
  const response = await api.post(`/admin/unverify-rider/${riderId}`);
  return response.data;
};

export const getRiderDetails = async (riderId) => {
  const response = await api.get(`/admin/riders/${riderId}`);
  return response.data?.rider;
};
