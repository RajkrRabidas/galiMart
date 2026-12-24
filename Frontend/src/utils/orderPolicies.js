export const CANCELLABLE_STATUSES = [
  "placed",
  "accepted",
  "preparing",
  "ready_for_rider",
  "rider_assigned",
];

export const RETURN_WINDOW_DAYS = 7;

export const CUSTOMER_CANCEL_REASONS = [
  "Ordered by mistake",
  "Found a better price",
  "Delivery taking too long",
  "Want to change items/address",
  "Other",
];

export const SELLER_CANCEL_REASONS = [
  "Item out of stock",
  "Shop closing soon",
  "Unable to fulfill order",
  "Other",
];

export const RETURN_REASONS = [
  "Damaged or broken item",
  "Wrong item delivered",
  "Missing items",
  "Expired or poor quality",
  "Not as described",
  "Other",
];

export const REFUND_STATUS_LABELS = {
  not_applicable: "No payment collected",
  pending: "Refund pending (3–5 business days)",
  processed: "Refund initiated",
  failed: "Refund needs attention",
};

export const canCancelOrder = (order) =>
  Boolean(order && CANCELLABLE_STATUSES.includes(order.status));

export const getReturnDaysLeft = (order) => {
  if (!order) return 0;
  const ref = order.deliveredAt || order.updatedAt || order.createdAt;
  if (!ref) return 0;
  const deadline = new Date(ref).getTime() + RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const remainingMs = deadline - Date.now();
  return remainingMs > 0 ? Math.ceil(remainingMs / (24 * 60 * 60 * 1000)) : 0;
};

export const canRequestReturn = (order) =>
  Boolean(
    order &&
      order.status === "delivered" &&
      !["requested", "approved"].includes(order.returnRequest?.status) &&
      getReturnDaysLeft(order) > 0,
  );
