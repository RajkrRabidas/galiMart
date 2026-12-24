import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  MapPin,
  Phone,
  RotateCcw,
  ShoppingCart,
  Store,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { useNavigate, useParams } from "react-router-dom";
import BottomNavbar from "../../components/BottomNavbar/BottomNavbar";
import OrderStatusBadge from "../../components/Orders/OrderStatusBadge";
import OrderActionModal from "../../components/Orders/OrderActionModal";
import {
  cancelOrder,
  fetchOrderDetails,
  requestOrderReturn,
  withdrawOrderReturn,
} from "../../api/orderApi";
import { useSocket } from "../../context/SocketContext";
import RiderOrderMap from "../Delivery/RiderOrderMap";
import { motion } from "framer-motion";
import {
  canCancelOrder,
  canRequestReturn,
  getReturnDaysLeft,
  REFUND_STATUS_LABELS,
} from "../../utils/orderPolicies";

const statusLabels = {
  placed: "Processing",
  accepted: "Accepted",
  preparing: "Preparing",
  ready_for_rider: "Ready for rider",
  rider_assigned: "Rider assigned",
  picked_up: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  return_requested: "Return requested",
  returned: "Returned",
};

const formatStatus = (status) =>
  statusLabels[status] || status?.replaceAll("_", " ") || "Unknown";

const formatCurrency = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

const formatDate = (date) =>
  date
    ? new Date(date).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "-";

const OrderDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const socket = useSocket();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMode, setActionMode] = useState(null); // "cancel" | "return" | null
  const [submitting, setSubmitting] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  const loadOrder = useCallback(async () => {
    try {
      const response = await fetchOrderDetails(id);
      setOrder(response.order);
      setError("");
    } catch (requestError) {
      console.error("Unable to fetch order details:", requestError);
      setError("Unable to load this order. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      try {
        const response = await fetchOrderDetails(id);
        if (isMounted) {
          setOrder(response.order);
          setError("");
        }
      } catch (requestError) {
        console.error("Unable to fetch order details:", requestError);
        if (isMounted) setError("Unable to load this order. Please try again.");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    init();
    return () => {
      isMounted = false;
    };
  }, [id]);

  useEffect(() => {
    if (!socket || !id) return undefined;

    const handleOrderEvent = (payload) => {
      if (!payload?.orderId || String(payload.orderId) === String(id)) {
        loadOrder();
      }
    };

    socket.on("order:updated", handleOrderEvent);
    socket.on("order:rider_assigned", handleOrderEvent);
    socket.on("order:cancelled", handleOrderEvent);
    socket.on("order:return_requested", handleOrderEvent);
    socket.on("order:return_updated", handleOrderEvent);

    return () => {
      socket.off("order:updated", handleOrderEvent);
      socket.off("order:rider_assigned", handleOrderEvent);
      socket.off("order:cancelled", handleOrderEvent);
      socket.off("order:return_requested", handleOrderEvent);
      socket.off("order:return_updated", handleOrderEvent);
    };
  }, [socket, id, loadOrder]);

  const handleActionConfirm = async ({ reason, note }) => {
    if (!actionMode || submitting) return;
    setSubmitting(true);
    try {
      const response =
        actionMode === "return"
          ? await requestOrderReturn(id, { reason, note })
          : await cancelOrder(id, { reason, note });
      if (response.order) setOrder(response.order);
      toast.success(
        response.message ||
          (actionMode === "return" ? "Return request submitted" : "Order cancelled"),
      );
      setActionMode(null);
    } catch (requestError) {
      toast.error(
        requestError.response?.data?.message ||
          (actionMode === "return"
            ? "Unable to submit return request."
            : "Unable to cancel this order."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawReturn = async () => {
    if (withdrawing) return;
    setWithdrawing(true);
    try {
      const response = await withdrawOrderReturn(id);
      if (response.order) setOrder(response.order);
      toast.success(response.message || "Return request withdrawn");
    } catch (requestError) {
      toast.error(
        requestError.response?.data?.message || "Unable to withdraw return request.",
      );
    } finally {
      setWithdrawing(false);
    }
  };

  if (loading) {
    return <PageMessage message="Loading order details..." />;
  }

  if (error || !order) {
    return <PageMessage message={error || "Order not found."} isError />;
  }

  const orderId = order._id || order.id;
  const status = formatStatus(order.status || order.orderStatus);
  const address = order.deliveryAddress || {};
  const items = order.items || [];
  const shopLocation = order.pickupAddress;
  const showCancel = canCancelOrder(order);
  const showReturn = canRequestReturn(order);
  const returnDaysLeft = showReturn ? getReturnDaysLeft(order) : 0;
  const returnReq = order.returnRequest;
  const hasReturnInfo = Boolean(returnReq?.status && returnReq.status !== "none");
  const isCancelled = order.status === "cancelled";
  const refundLabel = REFUND_STATUS_LABELS[order.refundStatus];
  const isActiveDelivery = !["delivered", "cancelled", "return_requested", "returned"].includes(
    order.status,
  );

  return (
    <div className="min-h-screen bg-[#FFF9ED] text-[#26352A]">
      <main className="mx-auto max-w-3xl px-4 pb-32 pt-5 sm:px-6 sm:pt-8">
        <header className="mb-6 flex items-center gap-3 rounded-[24px] bg-[#F8F1E3] p-4 sm:p-5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Back to orders"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#EEE4D2] text-[#173B25] transition hover:bg-[#E5D9C3]"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#778276]">Order details</p>
            <h1 className="truncate text-xl font-black text-[#173B25] sm:text-2xl">
              Order #{String(orderId).slice(-6)}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => navigate("/cart")}
            aria-label="Open shopping cart"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/80 text-[#173B25] transition hover:bg-white"
          >
            <ShoppingCart size={20} />
          </button>
        </header>

        <motion.div
          layoutId={`order-card-${orderId}`}
          className="reveal-mask mb-5 flex items-start justify-between gap-4 rounded-[24px] border border-[#EAE4D8] bg-white p-5 shadow-[0_8px_24px_rgba(38,53,42,0.05)] sm:p-6"
        >
          <div>
            <p className="text-sm font-semibold text-[#778276]">{order.shopName || "Store"}</p>
            <p className="mt-1 text-xs text-[#778276]">
              Placed {formatDate(order.createdAt)}
            </p>
          </div>
          <OrderStatusBadge status={status} />
        </motion.div>

        {isCancelled && (
          <section className="mb-5 rounded-[24px] border border-red-200 bg-red-50/80 p-5 text-red-900">
            <div className="flex items-start gap-3">
              <XCircle size={20} className="mt-0.5 shrink-0 text-red-600" />
              <div className="space-y-1 text-sm">
                <h2 className="font-bold">
                  Order Cancelled
                  {order.cancellation?.cancelledBy === "seller" ? " by store" : ""}
                </h2>
                {order.cancellation?.reason && (
                  <p>Reason: <span className="font-semibold">{order.cancellation.reason}</span></p>
                )}
                {order.cancellation?.note && (
                  <p className="text-xs text-red-800">{order.cancellation.note}</p>
                )}
                {refundLabel && (
                  <p className="pt-1 text-xs font-semibold">
                    {order.refundAmount > 0 ? `${formatCurrency(order.refundAmount)} · ` : ""}
                    {refundLabel}
                  </p>
                )}
                {order.cancellation?.cancelledAt && (
                  <p className="text-xs text-red-700/80">
                    Cancelled on {formatDate(order.cancellation.cancelledAt)}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {hasReturnInfo && (
          <section
            className={`mb-5 rounded-[24px] border p-5 ${
              returnReq.status === "approved"
                ? "border-teal-200 bg-teal-50/80 text-teal-900"
                : returnReq.status === "rejected"
                  ? "border-red-200 bg-red-50/80 text-red-900"
                  : "border-amber-200 bg-amber-50/80 text-amber-900"
            }`}
          >
            <div className="flex items-start gap-3">
              {returnReq.status === "rejected" ? (
                <AlertCircle size={20} className="mt-0.5 shrink-0 text-red-600" />
              ) : (
                <RotateCcw
                  size={20}
                  className={`mt-0.5 shrink-0 ${
                    returnReq.status === "approved" ? "text-teal-700" : "text-amber-700"
                  }`}
                />
              )}
              <div className="min-w-0 flex-1 space-y-1 text-sm">
                <h2 className="font-bold">
                  {returnReq.status === "requested"
                    ? "Return Request Submitted"
                    : returnReq.status === "approved"
                      ? "Return Approved"
                      : "Return Request Declined"}
                </h2>
                {returnReq.reason && (
                  <p>Reason: <span className="font-semibold">{returnReq.reason}</span></p>
                )}
                {returnReq.note && <p className="text-xs opacity-90">{returnReq.note}</p>}
                {returnReq.resolutionNote && (
                  <p className="pt-1 text-xs font-medium">
                    Store note: {returnReq.resolutionNote}
                  </p>
                )}
                {returnReq.status === "approved" && refundLabel && (
                  <p className="pt-1 text-xs font-semibold">
                    {order.refundAmount > 0 ? `${formatCurrency(order.refundAmount)} · ` : ""}
                    {refundLabel}
                  </p>
                )}
                {returnReq.status === "requested" && (
                  <button
                    type="button"
                    onClick={handleWithdrawReturn}
                    disabled={withdrawing}
                    className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
                  >
                    {withdrawing && <LoaderCircle size={13} className="animate-spin" />}
                    Withdraw Return Request
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        <section className="rounded-[24px] border border-[#EAE4D8] bg-white p-5 shadow-[0_8px_24px_rgba(38,53,42,0.05)] sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Store size={18} className="text-[#218653]" />
            <h2 className="font-bold text-[#26352A]">
              {order.shopName || "Gali Mart"}
            </h2>
          </div>
          {shopLocation && (
            <p className="mb-3 flex items-start gap-1.5 text-sm text-[#778276]">
              <MapPin size={15} className="mt-0.5 shrink-0" />
              {shopLocation}
            </p>
          )}
          <div className="divide-y divide-[#EEE8DC]">
            {items.map((item, index) => (
              <div
                className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                key={`${item.itemId || item.name}-${index}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F6F2E9]">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-[#778276]">Item</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#26352A]">
                      {item.name || "Item"}
                    </p>
                    <p className="text-sm text-[#778276]">
                      Qty {item.quantity || 0} · {formatCurrency(item.price)}
                    </p>
                  </div>
                </div>
                <p className="shrink-0 font-bold text-[#26352A]">
                  {formatCurrency(item.total ?? item.price * item.quantity)}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-4 rounded-[24px] border border-[#EAE4D8] bg-white p-5 shadow-[0_8px_24px_rgba(38,53,42,0.05)] sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <MapPin size={18} className="text-[#218653]" />
            <h2 className="font-bold text-[#26352A]">Delivery address</h2>
          </div>
          <p className="font-semibold text-[#26352A]">{address?.fullName}</p>
          <p className="text-sm leading-6 text-[#778276]">
            {address?.formattedAddress || "Address unavailable"}
          </p>
          {address?.mobile && (
            <p className="mt-2 inline-flex items-center gap-2 text-sm text-[#778276]">
              <Phone size={14} /> {address.mobile}
            </p>
          )}
        </section>

        <section className="mt-4 rounded-[24px] border border-[#EAE4D8] bg-white p-5 shadow-[0_8px_24px_rgba(38,53,42,0.05)] sm:p-6">
          <h2 className="mb-4 font-bold text-[#26352A]">Bill summary</h2>
          <div className="space-y-3 text-sm text-[#778276]">
            <BillRow label="Subtotal" value={order.subTotal} />
            <BillRow label="Delivery fee" value={order.deliveryFee} />
            <BillRow label="Platform fee" value={order.platformFee} />
            <div className="flex justify-between border-t border-[#EEE8DC] pt-3 text-base font-bold text-[#173B25]">
              <span>Total</span>
              <span>{formatCurrency(order.totalAmount)}</span>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2 text-xs text-[#778276]">
            {order.paymentMethod === "cod" && order.paymentStatus !== "paid" ? (
              <Clock3 size={15} className="text-[#E85D26]" />
            ) : (
              <CheckCircle2 size={15} className="text-[#218653]" />
            )}
            Payment:{" "}
            {order.paymentMethod === "razorpay"
              ? `Razorpay · ${order.paymentStatus || "pending"}`
              : order.paymentStatus === "paid"
                ? "Cash collected"
                : "Cash due on delivery"}
          </div>
        </section>

        {isActiveDelivery && (
          <button
            type="button"
            onClick={() => navigate(`/track-order/${orderId}`)}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#173B25] px-4 py-3 font-bold text-white shadow-sm transition hover:bg-[#245536]"
          >
            <Clock3 size={18} />
            Track order
          </button>
        )}

        {showCancel && (
          <button
            type="button"
            onClick={() => setActionMode("cancel")}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-bold text-red-700 transition hover:bg-red-100 cursor-pointer"
          >
            <XCircle size={18} />
            Cancel Order
          </button>
        )}

        {order.status === "picked_up" && (
          <p className="mt-3 rounded-xl border border-[#EAE4D8] bg-white px-4 py-3 text-center text-xs text-[#778276]">
            Your order is out for delivery and cannot be cancelled. Easy return is available after delivery.
          </p>
        )}

        {showReturn && (
          <div className="mt-5 rounded-[24px] border border-amber-200 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#173B25]">Need to return this order?</h3>
                <p className="mt-0.5 text-xs text-[#778276]">
                  Easy return window open for {returnDaysLeft} more day{returnDaysLeft === 1 ? "" : "s"}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActionMode("return")}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-bold text-white transition hover:bg-amber-700 cursor-pointer"
              >
                <RotateCcw size={16} />
                Request Return
              </button>
            </div>
          </div>
        )}

        {(order.status === "rider_assigned" || order.status === "picked_up") && (
          <section className="mt-4 overflow-hidden rounded-[24px] border border-[#EAE4D8] bg-white shadow-[0_8px_24px_rgba(38,53,42,0.05)]">
            <div className="border-b border-[#EEE8DC] p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-bold text-[#26352A]">
                <MapPin size={18} className="text-[#218653]" />
                Live Tracking
              </h2>
            </div>
            <RiderOrderMap currentOrder={order} />
          </section>
        )}
      </main>
      <BottomNavbar />

      <OrderActionModal
        open={Boolean(actionMode)}
        mode={actionMode || "cancel"}
        role="user"
        order={order}
        submitting={submitting}
        onClose={() => setActionMode(null)}
        onConfirm={handleActionConfirm}
      />
    </div>
  );
};

const BillRow = ({ label, value }) => (
  <div className="flex justify-between">
    <span>{label}</span>
    <span className="font-semibold text-[#26352A]">{formatCurrency(value)}</span>
  </div>
);

const PageMessage = ({ message, isError = false }) => (
  <div className="min-h-screen bg-[#FFF9ED] px-4 pt-24 text-center">
    <p className={isError ? "text-red-600" : "text-[#778276]"}>{message}</p>
  </div>
);

export default OrderDetails;
