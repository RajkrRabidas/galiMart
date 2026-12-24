import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Package,
  RotateCcw,
  Store,
  Truck,
  XCircle,
} from "lucide-react";
import { motion } from "framer-motion";
import { useCart } from "../../context/CartContext";
import OrderActionModal from "./OrderActionModal";
import { cancelOrder, requestOrderReturn } from "../../api/orderApi";
import {
  canCancelOrder,
  canRequestReturn,
  getReturnDaysLeft,
  REFUND_STATUS_LABELS,
} from "../../utils/orderPolicies";

const formatCurrency = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

const formatOrderTimestamp = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  const datePart = date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${datePart} at ${timePart}`;
};

const ACTIVE_STATUS_TEXT = {
  placed: "Order placed",
  accepted: "Accepted by store",
  preparing: "Preparing",
  ready_for_rider: "Ready for pickup",
  rider_assigned: "Rider assigned",
  picked_up: "Out for delivery",
};

const OrderCard = ({ order, onOrderUpdated }) => {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [actionMode, setActionMode] = useState(null); // "cancel" | "return" | null
  const [submitting, setSubmitting] = useState(false);

  const orderId = String(order._id || order.id || "");
  const status = String(order.status || order.orderStatus || "").toLowerCase();
  const shopName = order.shopName || order.shop?.name || "Store";
  const shopImage = order.shopImage || order.shop?.image || order.shop?.logo;
  const shopLocation =
    order.pickupAddress ||
    order.shop?.autoLocation?.formattedAddress ||
    order.shop?.address ||
    "";
  const items = Array.isArray(order.items) ? order.items : [];
  const visibleItems = items.slice(0, 3);
  const extraItemsCount = items.length - visibleItems.length;

  const showCancel = canCancelOrder(order);
  const showReturn = canRequestReturn(order);
  const returnDaysLeft = showReturn ? getReturnDaysLeft(order) : 0;
  const refundLabel = REFUND_STATUS_LABELS[order.refundStatus];

  const canReorder = Boolean(
    order.shopId &&
      items.length &&
      items.every((item) => item.itemId && Number(item.quantity) > 0),
  );

  const isActive = [
    "placed",
    "accepted",
    "preparing",
    "ready_for_rider",
    "rider_assigned",
    "picked_up",
  ].includes(status);

  const handleReorder = async (event) => {
    event?.stopPropagation();
    for (const item of items) {
      const added = await addToCart(
        { _id: item.itemId, shopId: order.shopId },
        item.quantity,
      );
      if (!added) return;
    }
    navigate("/cart");
  };

  const handleActionConfirm = async ({ reason, note }) => {
    if (!actionMode || submitting) return;
    setSubmitting(true);
    try {
      const response =
        actionMode === "return"
          ? await requestOrderReturn(orderId, { reason, note })
          : await cancelOrder(orderId, { reason, note });
      toast.success(
        response.message ||
          (actionMode === "return" ? "Return requested" : "Order cancelled"),
      );
      setActionMode(null);
      if (response.order && onOrderUpdated) {
        onOrderUpdated(response.order);
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (actionMode === "return"
            ? "Unable to submit return request."
            : "Unable to cancel order."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusLine = () => {
    if (status === "cancelled") {
      const subtext =
        order.refundAmount > 0 && refundLabel
          ? `${formatCurrency(order.refundAmount)} · ${refundLabel}`
          : order.cancellation?.reason || refundLabel || "Order cancelled";
      return (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#DC4545]">
            <AlertCircle size={14} className="shrink-0" />
            <span className="truncate">Cancelled</span>
          </div>
          <p className="mt-0.5 truncate pl-5 text-[11px] text-[#778276]">
            {subtext}
          </p>
        </div>
      );
    }

    if (status === "return_requested") {
      return (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B45309]">
            <RotateCcw size={14} className="shrink-0" />
            <span className="truncate">Return requested</span>
          </div>
          <p className="mt-0.5 truncate pl-5 text-[11px] text-[#778276]">
            {order.returnRequest?.reason || "Waiting for store review"}
          </p>
        </div>
      );
    }

    if (status === "returned") {
      return (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#218653]">
            <CheckCircle2 size={14} className="shrink-0" />
            <span className="truncate">Returned</span>
          </div>
          <p className="mt-0.5 truncate pl-5 text-[11px] text-[#778276]">
            {order.refundAmount > 0
              ? `${formatCurrency(order.refundAmount)} · ${refundLabel || "Refund initiated"}`
              : refundLabel || "Approved by store"}
          </p>
        </div>
      );
    }

    if (status === "delivered") {
      return (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#218653]">
            <CheckCircle2 size={14} className="shrink-0" />
            <span className="truncate">Delivered</span>
          </div>
          {showReturn && (
            <p className="mt-0.5 pl-5 text-[11px] text-[#778276]">
              Return open · {returnDaysLeft}d left
            </p>
          )}
        </div>
      );
    }

    return (
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E85D26]">
          {status === "picked_up" || status === "rider_assigned" ? (
            <Truck size={14} className="shrink-0" />
          ) : (
            <Clock3 size={14} className="shrink-0" />
          )}
          <span className="truncate">
            {ACTIVE_STATUS_TEXT[status] || "Processing"}
          </span>
        </div>
        <p className="mt-0.5 pl-5 text-[11px] text-[#778276]">
          Order #{orderId.slice(-6).toUpperCase()}
        </p>
      </div>
    );
  };

  return (
    <motion.article
      layoutId={`order-card-${orderId}`}
      className="overflow-hidden rounded-2xl border border-[#EAE4D8] bg-white shadow-[0_3px_12px_rgba(23,59,37,0.05)]"
    >
      {/* Shop header row */}
      <div className="flex items-start justify-between gap-3 border-b border-[#F1E9D9] p-3.5 sm:p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#EAE4D8] bg-[#F1E9D9] text-[#173B25]">
            {shopImage ? (
              <img src={shopImage} alt="" className="h-full w-full object-cover" />
            ) : (
              <Store size={20} strokeWidth={1.7} />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-bold leading-tight text-[#173B25]">
              {shopName}
            </h2>
            {shopLocation && (
              <p className="mt-0.5 truncate text-xs text-[#778276]">
                {shopLocation}
              </p>
            )}
            <p className="mt-0.5 text-[11px] font-medium text-[#778276]/80">
              #{orderId.slice(-8).toUpperCase()}
            </p>
          </div>
        </div>

        {order.shopId && (
          <button
            type="button"
            onClick={() => navigate(`/shop/${order.shopId}`)}
            className="inline-flex shrink-0 items-center gap-0.5 pt-0.5 text-xs font-semibold text-[#218653] transition hover:text-[#173B25] cursor-pointer"
          >
            View menu
            <ChevronRight size={13} />
          </button>
        )}
      </div>

      {/* Items list */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => navigate(`/orders/${orderId}`)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            navigate(`/orders/${orderId}`);
          }
        }}
        className="px-3.5 py-3 text-left transition hover:bg-[#FFF9ED]/60 sm:px-4 cursor-pointer"
      >
        <div className="space-y-1.5">
          {visibleItems.map((item, idx) => (
            <div
              key={`${orderId}-${item.itemId || item.name}-${idx}`}
              className="flex items-center gap-2 text-[13px] text-[#26352A]"
            >
              <span className="grid h-4 w-4 shrink-0 place-items-center overflow-hidden rounded-[4px] border border-[#EAE4D8] bg-[#F1E9D9] text-[#778276]">
                {item.image ? (
                  <img
                    src={item.image}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Package size={10} />
                )}
              </span>
              <span className="truncate">
                <span className="font-medium text-[#778276]">
                  {item.quantity || 1} ×
                </span>{" "}
                <span className="font-semibold text-[#26352A]">
                  {item.name || "Item"}
                </span>
              </span>
            </div>
          ))}
          {extraItemsCount > 0 && (
            <p className="pl-6 text-[11px] font-medium text-[#778276]">
              +{extraItemsCount} more item{extraItemsCount === 1 ? "" : "s"}
            </p>
          )}
        </div>

        {/* Timestamp & Total */}
        <div className="mt-3 flex items-center justify-between gap-2 pt-2 text-xs">
          <span className="text-[#778276]">
            {formatOrderTimestamp(order.createdAt)}
          </span>
          <span className="inline-flex items-center gap-0.5 font-bold tabular-nums text-[#173B25]">
            {formatCurrency(order.totalAmount ?? order.total)}
            <ChevronRight size={14} className="text-[#778276]" />
          </span>
        </div>
      </div>

      {/* Footer status & actions */}
      <div className="flex items-center justify-between gap-3 border-t border-dashed border-[#EAE4D8] px-3.5 py-3 sm:px-4">
        {renderStatusLine()}

        <div className="flex shrink-0 items-center gap-2">
          {showCancel && (
            <button
              type="button"
              onClick={() => setActionMode("cancel")}
              className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-[#EAE4D8] bg-white px-2.5 text-xs font-semibold text-[#26352A] transition hover:border-[#DC4545]/40 hover:bg-red-50 hover:text-[#DC4545] cursor-pointer"
            >
              <XCircle size={13} />
              Cancel
            </button>
          )}

          {showReturn && (
            <button
              type="button"
              onClick={() => setActionMode("return")}
              className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-[#F59E0B]/40 bg-[#FFF9ED] px-2.5 text-xs font-semibold text-[#B45309] transition hover:bg-[#FEF3C7] cursor-pointer"
            >
              Return
            </button>
          )}

          {isActive ? (
            <button
              type="button"
              onClick={() => navigate(`/track-order/${orderId}`)}
              className="inline-flex h-8.5 items-center justify-center rounded-lg bg-[#173B25] px-3.5 text-xs font-semibold text-white transition hover:bg-[#245536] cursor-pointer"
            >
              Track
            </button>
          ) : (
            <button
              type="button"
              onClick={handleReorder}
              disabled={!canReorder}
              className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg bg-[#173B25] px-3.5 text-xs font-semibold text-white transition hover:bg-[#245536] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw size={13} />
              Reorder
            </button>
          )}
        </div>
      </div>

      <OrderActionModal
        open={Boolean(actionMode)}
        mode={actionMode || "cancel"}
        role="user"
        order={order}
        submitting={submitting}
        onClose={() => setActionMode(null)}
        onConfirm={handleActionConfirm}
      />
    </motion.article>
  );
};

export default OrderCard;
