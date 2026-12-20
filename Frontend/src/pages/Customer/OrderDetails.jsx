import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  MapPin,
  Phone,
  ShoppingCart,
  Store,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import BottomNavbar from "../../components/BottomNavbar/BottomNavbar";
import OrderStatusBadge from "../../components/Orders/OrderStatusBadge";
import { fetchOrderDetails } from "../../api/orderApi";
import { useSocket } from "../../context/SocketContext";
import RiderOrderMap from "../Delivery/RiderOrderMap";
import { motion } from "framer-motion";

const statusLabels = {
  placed: "Processing",
  accepted: "Accepted",
  preparing: "Preparing",
  ready_for_rider: "Ready for rider",
  rider_assigned: "Rider assigned",
  picked_up: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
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

  useEffect(() => {
    let isMounted = true;

    const loadOrder = async () => {
      try {
        const response = await fetchOrderDetails(id);
        if (isMounted) setOrder(response.order);
      } catch (requestError) {
        console.error("Unable to fetch order details:", requestError);
        if (isMounted) setError("Unable to load this order. Please try again.");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadOrder();
    return () => {
      isMounted = false;
    };
  }, [id]);

  useEffect(() => {
    if (!socket || !id) return;

    socket.emit("join-room", `user:${id}`);
    return () => {
      socket.emit("leave", `user:${id}`);
    };
  }, [socket, id]);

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

        {order.status !== "delivered" && order.status !== "cancelled" && (
          <button
            type="button"
            onClick={() => navigate(`/track-order/${orderId}`)}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#173B25] px-4 py-3 font-bold text-white shadow-sm transition hover:bg-[#245536]"
          >
            <Clock3 size={18} />
            Track order
          </button>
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
