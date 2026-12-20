import OrderStatusBadge from "./OrderStatusBadge";
import { useNavigate } from "react-router-dom";
import { Check, MapPin, Package, RotateCcw, Store } from "lucide-react";
import { motion } from "framer-motion";
import { useCart } from "../../context/CartContext";

const trackingSteps = ["Order placed", "Preparing", "On the way", "Delivered"];

const getTrackingStep = (status) => {
  switch (status?.toLowerCase()) {
    case "cancelled":
      return -1;
    case "delivered":
      return 3;
    case "picked_up":
    case "rider_assigned":
      return 2;
    case "accepted":
    case "preparing":
    case "ready_for_rider":
      return 1;
    default:
      return 0;
  }
};

const formatCurrency = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

const OrderCard = ({ order }) => {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const firstItem = order.items?.[0];
  const orderId = String(order._id || order.id || "");
  const status = order.status || order.orderStatus;
  const statusLabel = status
    ? status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "Unknown";
  const orderDate = order.createdAt
    ? new Date(order.createdAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "-";
  const shopName = order.shopName || order.shop?.name || "Store";
  const shopImage = order.shopImage || order.shop?.image || order.shop?.logo;
  const shopLocation =
    order.pickupAddress ||
    order.shop?.autoLocation?.formattedAddress ||
    order.shop?.address;
  const trackingStep = getTrackingStep(status);
  const canReorder = Boolean(
    order.shopId &&
      order.items?.length &&
      order.items.every((item) => item.itemId && Number(item.quantity) > 0),
  );

  const handleReorder = async () => {
    for (const item of order.items) {
      const added = await addToCart(
        { _id: item.itemId, shopId: order.shopId },
        item.quantity,
      );
      if (!added) return;
    }

    navigate("/cart");
  };

  return (
    <motion.article
      layoutId={`order-card-${orderId}`}
      className="reveal-mask rounded-[24px] border border-[#EAE4D8] bg-white p-4 shadow-[0_8px_24px_rgba(38,53,42,0.06)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#F1E9D9] text-[#173B25]">
            {shopImage ? (
              <img src={shopImage} alt="" className="h-full w-full object-cover" />
            ) : (
              <Store size={23} strokeWidth={1.7} />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold text-[#26352A] sm:text-lg">
              {shopName}
            </h2>
            <p className="mt-1 flex items-center gap-1 truncate text-xs text-[#778276]">
              <MapPin size={13} className="shrink-0" />
              {shopLocation || "Store location unavailable"}
            </p>
            <div className="mt-2">
              <OrderStatusBadge status={statusLabel} />
            </div>
          </div>
        </div>

        <div className="ml-auto text-right text-xs text-[#778276]">
          <p>
            Order <span className="font-bold text-[#26352A]">#{orderId.slice(-8).toUpperCase()}</span>
          </p>
          <p className="mt-1">{orderDate}</p>
        </div>
      </div>

      <div className="mt-6 px-1 sm:px-3">
        <div className="grid grid-cols-4">
          {trackingSteps.map((step, index) => {
            const isComplete = index < trackingStep || trackingStep === 3;
            const isActive = index === trackingStep && trackingStep !== 3;

            return (
              <div className="relative flex flex-col items-center text-center" key={step}>
                {index > 0 && (
                  <span
                    className={`absolute right-1/2 top-3 h-0.5 w-full ${
                      index <= trackingStep ? "bg-[#218653]" : "bg-[#EAE4D8]"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`relative z-10 grid h-6 w-6 place-items-center rounded-full ${
                    isComplete
                      ? "bg-[#218653] text-white"
                      : isActive
                        ? "bg-[#E85D26] text-white"
                        : "bg-[#EAE4D8] text-[#778276]"
                  }`}
                >
                  {isComplete ? <Check size={14} /> : <span className="h-2 w-2 rounded-full bg-current" />}
                </span>
                <span className="mt-2 text-[10px] font-semibold leading-4 text-[#778276] sm:text-xs">
                  {step}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="my-5 border-t border-[#EEE8DC]" />

      <div className="flex items-center gap-3">
        <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#F6F2E9] text-[#778276]">
          {firstItem?.image ? (
            <img
              src={firstItem.image}
              alt={firstItem.name || "Ordered product"}
              className="h-full w-full object-cover"
            />
          ) : (
            <Package size={23} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-[#26352A]">
            {firstItem?.name || "Order items"}
          </p>
          <p className="mt-1 text-xs text-[#778276]">
            Qty {firstItem?.quantity || 0}
            {order.items?.length > 1
              ? ` · +${order.items.length - 1} more item${order.items.length === 2 ? "" : "s"}`
              : ""}
          </p>
        </div>
        <p className="shrink-0 text-base font-extrabold text-[#173B25]">
          {formatCurrency(order.totalAmount ?? order.total)}
        </p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => navigate(`/orders/${orderId}`)}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#173B25] bg-[#FFFDF8] px-3 text-sm font-bold text-[#173B25] transition hover:bg-[#F3F7F1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B25]"
        >
          View Details
        </button>
        <button
          type="button"
          onClick={handleReorder}
          disabled={!canReorder}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#173B25] px-3 text-sm font-bold text-white transition hover:bg-[#245536] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B25]"
        >
          <RotateCcw size={16} />
          Reorder
        </button>
      </div>
    </motion.article>
  );
};

export default OrderCard;
