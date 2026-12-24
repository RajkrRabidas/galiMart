import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  AlertCircle,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  Phone,
  RotateCcw,
  Search,
  UserRound,
  XCircle,
} from "lucide-react";
import BottomNavbar from "../../components/Shopkeeper/BottomNavbar";
import OrderActionModal from "../../components/Orders/OrderActionModal";
import { useShops } from "../../context/ShopContext";
import { useSocket } from "../../context/SocketContext";
import { useAuth } from "../../context/AuthContext";
import {
  cancelOrder,
  fetchShopOrders,
  respondToReturnRequest,
  retryRiderAssignment,
  updateOrderStatus,
} from "../../api/orderApi";
import { canCancelOrder, REFUND_STATUS_LABELS } from "../../utils/orderPolicies";
import newOrderSound from "../../assets/notification.wav";
import { createNotificationPlayer } from "../../utils/notificationSound";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

const FILTERS = [
  { id: "all", label: "All", statuses: null },
  { id: "placed", label: "New", statuses: ["placed"] },
  { id: "cooking", label: "Cooking", statuses: ["accepted", "preparing"] },
  { id: "ready", label: "Ready", statuses: ["ready_for_rider", "rider_assigned", "picked_up"] },
  { id: "delivered", label: "Completed", statuses: ["delivered"] },
  { id: "cancelled", label: "Cancelled", statuses: ["cancelled"] },
  { id: "returns", label: "Returns", statuses: ["return_requested", "returned"] },
];

const STATUS_META = {
  placed: { label: "New Order", dot: "bg-emerald-500", text: "text-emerald-700" },
  accepted: { label: "Accepted", dot: "bg-blue-500", text: "text-blue-700" },
  preparing: { label: "Preparing", dot: "bg-amber-500", text: "text-amber-700" },
  ready_for_rider: { label: "Ready for Rider", dot: "bg-violet-500", text: "text-violet-700" },
  rider_assigned: { label: "Rider Assigned", dot: "bg-sky-500", text: "text-sky-700" },
  picked_up: { label: "Picked Up", dot: "bg-cyan-500", text: "text-cyan-700" },
  delivered: { label: "Completed", dot: "bg-emerald-500", text: "text-emerald-700" },
  cancelled: { label: "Cancelled", dot: "bg-rose-500", text: "text-rose-700" },
  return_requested: { label: "Return Requested", dot: "bg-amber-500", text: "text-amber-700" },
  returned: { label: "Returned", dot: "bg-teal-500", text: "text-teal-700" },
};

const formatMoney = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

const formatDateTime = (timestamp) => {
  if (!timestamp) return "Recent order";

  const date = new Date(timestamp);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();

  const time = date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (isToday) {
    return `Today • ${time}`;
  }

  const dayMonth = date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return `${dayMonth} • ${time}`;
};

const getNextStatus = (status) => ({
  placed: "accepted",
  accepted: "preparing",
  preparing: "ready_for_rider",
})[status] || null;

const getActionLabel = (status) => ({
  placed: "Accept Order",
  accepted: "Start Preparing",
  preparing: "Mark as Ready",
})[status] || "View Order";

const ReadyForRiderRetry = ({ order, onRetry }) => {
  const [retryVisible, setRetryVisible] = useState(false);

  useEffect(() => {
    if (order.status !== "ready_for_rider") return undefined;

    const timer = setTimeout(() => {
      setRetryVisible(true);
    }, 5000); // 5 minutes

    return () => clearTimeout(timer);
  }, [order._id, order.status]);

  if (order.status !== "ready_for_rider" || !retryVisible) return null;

  return (
    <button
      type="button"
      onClick={() => onRetry(order._id)}
      className="mt-3 w-full rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-semibold text-violet-700 transition hover:bg-violet-100 cursor-pointer"
    >
      Retry rider assignment
    </button>
  );
};

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState("all");
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [cancelTargetOrder, setCancelTargetOrder] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [returnActionOrderId, setReturnActionOrderId] = useState(null);
  const [returnNotes, setReturnNotes] = useState({});
  const [shop, setShop] = useState(null);
  const [search, setSearch] = useState("");
  const [todayOnly, setTodayOnly] = useState(true);
  const socket = useSocket();
  const navigate = useNavigate();
  const { getMyShop } = useShops();
  const { user } = useAuth();
  const notificationPlayerRef = useRef(null);

  if (notificationPlayerRef.current == null) {
    notificationPlayerRef.current = createNotificationPlayer(newOrderSound);
  }

  useEffect(() => {
    const unlockAudio = () => {
      notificationPlayerRef.current?.unlock();
    };

    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      notificationPlayerRef.current?.destroy();
    };
  }, []);

  const fetchOrders = async (shopId) => {
    if (!shopId) {
      setOrders([]);
      setLoading(false);
      setError(false);
      return;
    }

    try {
      setLoading(true);
      setError(false);
      const response = await fetchShopOrders(shopId);
      setOrders(Array.isArray(response?.orders) ? response.orders : []);
    } catch (errorInfo) {
      console.error("Failed to fetch shop orders:", errorInfo);
      setOrders([]);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    const loadShopAndOrders = async () => {
      try {
        const shopData = await getMyShop();
        if (!mounted) return;
        setShop(shopData);
        await fetchOrders(shopData?._id);
      } catch (errorInfo) {
        console.error("Failed to load shop orders:", errorInfo);
        if (mounted) {
          setError(true);
          setLoading(false);
        }
      }
    };

    loadShopAndOrders();
    return () => {
      mounted = false;
    };
  }, [getMyShop]);

  useEffect(() => {
    if (!socket || !shop?._id) return undefined;

    const refreshOrders = () => fetchOrders(shop._id);
    const handleNewOrder = () => {
      refreshOrders();
      notificationPlayerRef.current?.play();
    };

    socket.on("order:new", handleNewOrder);
    socket.on("order:rider_assigned", refreshOrders);
    socket.on("order:updated", refreshOrders);
    socket.on("order:cancelled", refreshOrders);
    socket.on("order:return_requested", handleNewOrder);
    socket.on("order:return_updated", refreshOrders);

    return () => {
      socket.off("order:new", handleNewOrder);
      socket.off("order:rider_assigned", refreshOrders);
      socket.off("order:updated", refreshOrders);
      socket.off("order:cancelled", refreshOrders);
      socket.off("order:return_requested", handleNewOrder);
      socket.off("order:return_updated", refreshOrders);
    };
  }, [socket, shop?._id]);

  const summary = useMemo(() => {
    const totalOrders = orders.length;
    const pendingOrders = orders.filter(
      (order) =>
        !["delivered", "cancelled", "return_requested", "returned"].includes(order.status),
    ).length;
    const acceptedOrders = orders.filter((order) => order.status === "accepted").length;
    const completedOrders = orders.filter((order) => order.status === "delivered").length;

    return { totalOrders, pendingOrders, acceptedOrders, completedOrders };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const activeFilter = FILTERS.find((item) => item.id === filter);
    const query = search.trim().toLowerCase();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const tomorrow = new Date(todayStart);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return orders.filter((order) => {
      if (activeFilter?.statuses && !activeFilter.statuses.includes(order.status)) {
        const isReturn = filter === "returns" &&
          ["requested", "approved", "rejected"].includes(order.returnRequest?.status);
        if (!isReturn) return false;
      }
      if (todayOnly) {
        const createdAt = new Date(order.createdAt);
        if (createdAt < todayStart || createdAt >= tomorrow) return false;
      }
      if (!query) return true;
      const searchable = [
        order._id,
        order.customerName,
        order.userName,
        order.deliveryAddress?.mobile,
        order.mobile,
        ...(order.items || []).map((item) => item.name),
      ].filter(Boolean).join(" ").toLowerCase();
      return searchable.includes(query);
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [filter, orders, search, todayOnly]);

  const getFilterCount = (item) => {
    return orders.filter((order) => {
      if (todayOnly) {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setDate(end.getDate() + 1);
        const createdAt = new Date(order.createdAt);
        if (createdAt < start || createdAt >= end) return false;
      }
      if (!item.statuses) return true;
      if (item.id === "returns") {
        return item.statuses.includes(order.status) ||
          ["requested", "approved", "rejected"].includes(order.returnRequest?.status);
      }
      return item.statuses.includes(order.status);
    }).length;
  };

  const handleStatusUpdate = async (orderId, status) => {
    try {
      await updateOrderStatus(orderId, status);
      await fetchOrders(shop?._id);
      toast.success("Order updated");
    } catch (errorInfo) {
      toast.error(errorInfo.response?.data?.message || "Unable to update order");
    }
  };

  const handleCancelConfirm = async ({ reason, note }) => {
    if (!cancelTargetOrder || cancelling) return;
    setCancelling(true);
    try {
      const response = await cancelOrder(cancelTargetOrder._id, { reason, note });
      toast.success(response.message || "Order cancelled");
      setCancelTargetOrder(null);
      await fetchOrders(shop?._id);
    } catch (errorInfo) {
      toast.error(errorInfo.response?.data?.message || "Unable to cancel order");
    } finally {
      setCancelling(false);
    }
  };

  const handleReturnDecision = async (orderId, action) => {
    if (returnActionOrderId) return;
    setReturnActionOrderId(orderId);
    try {
      const response = await respondToReturnRequest(orderId, {
        action,
        note: returnNotes[orderId] || "",
      });
      toast.success(
        response.message || (action === "approve" ? "Return approved" : "Return declined"),
      );
      setReturnNotes((current) => {
        const next = { ...current };
        delete next[orderId];
        return next;
      });
      await fetchOrders(shop?._id);
    } catch (errorInfo) {
      toast.error(errorInfo.response?.data?.message || "Unable to process return request");
    } finally {
      setReturnActionOrderId(null);
    }
  };

  const handleRetry = async (orderId) => {
    if (!shop?._id) return;

    if (orderId) {
      try {
        await retryRiderAssignment(orderId);
        toast.success("Rider assignment retry started");
      } catch (errorInfo) {
        toast.error(errorInfo.response?.data?.message || "Unable to retry rider assignment");
      }
    }

    await fetchOrders(shop._id);
  };

  return (
    <div className="min-h-screen bg-[#f5f7f5] pb-28 text-[#26352A]">
      <header className="border-b border-[#EAE4D8] bg-white">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-[#26352A] sm:text-xl">
              Hi, {user?.fullName || user?.name || "there"}, here&apos;s today&apos;s orders!
            </h1>
            <p className="mt-0.5 text-xs text-[#778276]">
              {new Date().toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button type="button" onClick={() => setFilter("placed")} className="relative grid h-10 w-10 place-items-center rounded-full bg-emerald-50 text-[#173B25]" aria-label="Show new order notifications">
              <Bell size={18} />
              {summary.pendingOrders > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#F59E0B]" />}
            </button>
            <button type="button" onClick={() => navigate("/seller/profile")} className="flex min-w-0 items-center gap-2 rounded-full p-1 pr-2 text-left hover:bg-[#f5f7f5]">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#173B25] text-sm font-bold text-white">
                {(user?.fullName || user?.name || shop?.name || "S").charAt(0).toUpperCase()}
              </span>
              <span className="hidden min-w-0 sm:block">
                <span className="block max-w-36 truncate text-[10px] text-[#778276]">Merchant account</span>
                <span className="block max-w-36 truncate text-xs font-semibold">{shop?.name || "Your shop"}</span>
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-3 pt-5 sm:px-6 sm:pt-7">
        <section className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">Order List</h2>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <label className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#778276]" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search orders..."
                aria-label="Search orders"
                className="h-10 w-full rounded-full border border-[#EAE4D8] bg-white pl-9 pr-3 text-xs outline-none transition focus:border-[#173B25] focus:ring-2 focus:ring-[#173B25]/10"
              />
            </label>
            <button
              type="button"
              onClick={() => setTodayOnly((current) => !current)}
              aria-pressed={todayOnly}
              className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition ${
                todayOnly
                  ? "border-[#173B25] bg-[#173B25] text-white"
                  : "border-[#EAE4D8] bg-white text-[#26352A] hover:border-[#173B25]/40"
              }`}
            >
              <CalendarDays size={15} />
              {todayOnly ? "Today" : "All dates"}
            </button>
          </div>
        </section>

        <div className="mb-4 overflow-x-auto pb-1">
          <div className="flex min-w-max gap-2">
            {FILTERS.map((item) => {
              const isActive = filter === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`relative inline-flex items-center gap-2 overflow-hidden rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-200 cursor-pointer sm:text-sm ${
                    isActive
                      ? "border-[#173B25] text-white shadow-sm"
                      : "border-[#EAE4D8] bg-white text-[#526052] hover:border-[#173B25]/40 hover:text-[#173B25]"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="seller-order-pill"
                      className="absolute inset-0 rounded-xl bg-[#173B25]"
                      transition={{ type: "spring", stiffness: 520, damping: 32 }}
                    />
                  )}
                  <motion.span
                    key={`${item.id}-${isActive}`}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className="relative z-10 inline-flex items-center gap-2"
                  >
                    {item.label}
                    <span className={`min-w-5 rounded-full px-1.5 py-0.5 text-[10px] ${isActive ? "bg-white/20 text-white" : "bg-[#f0f3f0] text-[#778276]"}`}>
                      {getFilterCount(item)}
                    </span>
                  </motion.span>
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
              <div key={item} className="animate-pulse rounded-2xl border border-[#EAE4D8] bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <div className="h-4 w-28 rounded bg-slate-200" />
                  <div className="h-4 w-10 rounded bg-slate-200" />
                </div>
                <div className="mt-4 h-4 w-32 rounded bg-slate-200" />
                <div className="mt-4 h-12 rounded bg-slate-100" />
                <div className="mt-4 h-7 w-24 rounded-full bg-slate-200" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <AlertCircle size={22} />
            </div>
            <h2 className="mt-4 text-xl font-bold text-[#26352A]">Unable to load orders</h2>
            <p className="mt-2 text-sm text-[#778276]">Something went wrong while fetching your orders.</p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-5 rounded-full bg-[#173B25] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#245536]"
            >
              Try Again
            </button>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-[#EAE4D8] bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-[#173B25]">
              <Clock3 size={26} />
            </div>
            <h2 className="mt-4 text-xl font-bold text-[#26352A]">
              {orders.length === 0 ? "No orders yet" : "No matching orders"}
            </h2>
            <p className="mt-2 text-sm text-[#778276]">
              {orders.length === 0
                ? "Your customer orders will appear here."
                : "Adjust your search, date, or status filter."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {filteredOrders.map((order) => {
              const nextStatus = getNextStatus(order.status);
              const actionLabel = nextStatus ? getActionLabel(order.status) : "View Order";
              const statusMeta = STATUS_META[order.status] || {
                label: order.status || "Order",
                dot: "bg-slate-500",
                text: "text-slate-700",
              };
              const customerName = order.customerName || order.userName || "Customer";
              const customerPhone = order.deliveryAddress?.mobile || order.mobile;
              const readableItems = Array.isArray(order.items) ? order.items : [];
              const visibleItems = readableItems.slice(0, 3);
              const remainingItems = readableItems.length - visibleItems.length;
              const isExpanded = expandedOrderId === order._id;

              return (
                <div
                  key={order._id}
                  className={`rounded-2xl border bg-white p-3 shadow-[0_1px_3px_rgba(38,53,42,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-3.5 ${
                    order.status === "placed" ? "border-emerald-200 ring-1 ring-emerald-50" : "border-[#EAE4D8]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#26352A]">{customerName}</p>
                      <p className="mt-0.5 text-[10px] font-medium text-[#778276]">
                        Order #{order._id?.slice(-6).toUpperCase() || "ORDER"}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-[#778276]">
                        <Clock3 size={12} />
                        <span>{formatDateTime(order.createdAt)}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-base font-black tracking-tight text-[#173B25]">{formatMoney(order.totalAmount)}</div>
                      <p className={`mt-1 text-[10px] font-semibold ${order.paymentMethod === "cod" && order.paymentStatus !== "paid" ? "text-amber-700" : "text-[#778276]"}`}>
                        {order.paymentMethod === "cod"
                          ? order.paymentStatus === "paid" ? "COD · cash collected" : "COD · collect at delivery"
                          : "Paid online"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-dashed border-[#EAE4D8] pt-2.5">
                    <div className="flex min-w-0 items-center gap-2 text-[11px] text-[#778276]">
                      <UserRound size={13} className="shrink-0" />
                      <span className="truncate">
                        {order.deliveryAddress?.formattedAddress || "Customer order"}
                      </span>
                    </div>

                    {customerPhone && (
                      <a
                        href={`tel:${customerPhone}`}
                        onClick={(event) => event.stopPropagation()}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#EAE4D8] bg-[#f8faf8] px-2 py-1 text-[10px] font-semibold text-[#526052] transition hover:border-[#173B25]/30"
                      >
                        <Phone size={12} />
                        Call
                      </a>
                    )}
                  </div>

                  <div className="mt-2.5 space-y-1.5 border-t border-dashed border-[#EAE4D8] pt-2.5">
                    {visibleItems.map((item) => (
                      <div key={`${order._id}-${item.itemId || item.name || item._id}`} className="flex items-center justify-between gap-3 text-xs text-[#526052]">
                        <span className="flex min-w-0 items-center gap-1.5">
                          {item.image && <img src={item.image} alt="" className="h-7 w-7 shrink-0 rounded-md object-cover" />}
                          <span className="min-w-0">
                            <span className="block truncate"><span className="font-semibold text-[#245536]">{item.quantity || 1}x</span> {item.name || "Item"}</span>
                            {item.variant && <span className="block truncate text-[10px] text-[#778276]">{[item.variant.size, item.variant.colour, item.variant.sku].filter(Boolean).join(" · ")}</span>}
                          </span>
                        </span>
                        <span className="shrink-0 font-medium text-[#26352A]">{formatMoney(item.total ?? item.price * (item.quantity || 1))}</span>
                      </div>
                    ))}

                    {remainingItems > 0 && (
                      <div className="text-[10px] font-medium text-[#778276]">+ {remainingItems} more item{remainingItems > 1 ? "s" : ""}</div>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE4D8] pt-3">
                    <div className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusMeta.text} ${
                      order.status === "placed" ? "bg-purple-50" :
                        order.status === "preparing" || order.status === "accepted" ? "bg-amber-50" :
                          ["ready_for_rider", "rider_assigned", "picked_up"].includes(order.status) ? "bg-sky-50" :
                            order.status === "delivered" ? "bg-emerald-50" :
                              order.status === "cancelled" ? "bg-rose-50" : "bg-slate-50"
                    }`}>
                      <span className={`inline-block h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                        {statusMeta.label}
                    </div>

                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        if (nextStatus) {
                          handleStatusUpdate(order._id, nextStatus);
                          return;
                        }
                        setExpandedOrderId((current) => (current === order._id ? null : order._id));
                      }}
                      className={`inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                        nextStatus
                          ? "bg-[#173B25] text-white shadow-sm hover:bg-[#245536]"
                          : "border border-[#EAE4D8] bg-white text-[#526052] hover:border-[#173B25]/40"
                      }`}
                    >
                      {nextStatus ? actionLabel : "View Order"}
                    </button>
                  </div>

                  {order.status === "cancelled" && (
                    <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-900">
                      <p className="font-semibold">
                        Order cancelled{order.cancellation?.cancelledBy ? ` by ${order.cancellation.cancelledBy}` : ""}
                      </p>
                      {order.cancellation?.reason && <p className="mt-1">Reason: {order.cancellation.reason}</p>}
                      {order.cancellation?.note && <p className="mt-0.5 text-rose-800">{order.cancellation.note}</p>}
                      {REFUND_STATUS_LABELS[order.refundStatus] && (
                        <p className="mt-1 font-medium">
                          {order.refundAmount > 0 ? `${formatMoney(order.refundAmount)} · ` : ""}
                          {REFUND_STATUS_LABELS[order.refundStatus]}
                        </p>
                      )}
                    </div>
                  )}

                  {order.status === "return_requested" && (
                    <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950">
                      <div className="flex items-center gap-1.5 font-bold text-amber-900">
                        <RotateCcw size={14} />
                        Customer requested a return
                      </div>
                      {order.returnRequest?.reason && (
                        <p className="mt-1">Reason: <span className="font-semibold">{order.returnRequest.reason}</span></p>
                      )}
                      {order.returnRequest?.note && (
                        <p className="mt-0.5 text-amber-900/90">{order.returnRequest.note}</p>
                      )}
                      <input
                        type="text"
                        maxLength={400}
                        value={returnNotes[order._id] || ""}
                        onChange={(event) =>
                          setReturnNotes((current) => ({ ...current, [order._id]: event.target.value }))
                        }
                        placeholder="Optional note for customer (e.g. pickup time or decline reason)"
                        className="mt-2.5 w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-amber-600"
                      />
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={returnActionOrderId === order._id}
                          onClick={() => handleReturnDecision(order._id, "approve")}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-teal-600 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
                        >
                          <CheckCircle2 size={14} />
                          Approve Return
                        </button>
                        <button
                          type="button"
                          disabled={returnActionOrderId === order._id}
                          onClick={() => handleReturnDecision(order._id, "reject")}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-rose-300 bg-white px-3.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60 cursor-pointer"
                        >
                          <XCircle size={14} />
                          Decline
                        </button>
                      </div>
                    </div>
                  )}

                  {order.status === "returned" && (
                    <div className="mt-4 rounded-2xl border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-900">
                      <p className="font-semibold">Return approved</p>
                      {order.returnRequest?.reason && <p className="mt-1">Reason: {order.returnRequest.reason}</p>}
                      {REFUND_STATUS_LABELS[order.refundStatus] && (
                        <p className="mt-1 font-medium">
                          {order.refundAmount > 0 ? `${formatMoney(order.refundAmount)} · ` : ""}
                          {REFUND_STATUS_LABELS[order.refundStatus]}
                        </p>
                      )}
                    </div>
                  )}

                  <ReadyForRiderRetry
                    order={order}
                    onRetry={handleRetry}
                  />

                  {isExpanded && (
                    <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-slate-500">Order details</h3>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setExpandedOrderId(null);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600"
                        >
                          Hide details
                          <ChevronUp size={14} />
                        </button>
                      </div>

                      <div className="grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] uppercase tracking-wide text-slate-500">Order ID</p>
                          <p className="mt-1 font-medium text-slate-900">#{(order._id || "").slice(-6).toUpperCase()}</p>
                        </div>
                        <div>
                          <p className="text-[11px] uppercase tracking-wide text-slate-500">Order total</p>
                          <p className="mt-1 font-medium text-emerald-700">{formatMoney(order.totalAmount)}</p>
                        </div>
                        <div>
                          <p className="text-[11px] uppercase tracking-wide text-slate-500">Customer</p>
                          <p className="mt-1 font-medium text-slate-900">{customerName}</p>
                        </div>
                        <div>
                          <p className="text-[11px] uppercase tracking-wide text-slate-500">Payment</p>
                          <p className="mt-1 font-medium text-slate-900">{order.paymentStatus || "Paid"}</p>
                        </div>
                        {order.deliveryAddress?.formattedAddress && (
                          <div className="sm:col-span-2">
                            <p className="text-[11px] uppercase tracking-wide text-slate-500">Delivery address</p>
                            <p className="mt-1 font-medium text-slate-800">{order.deliveryAddress.formattedAddress}</p>
                          </div>
                        )}
                        {order.pickupAddress && (
                          <div className="sm:col-span-2">
                            <p className="text-[11px] uppercase tracking-wide text-slate-500">Pickup address</p>
                            <p className="mt-1 font-medium text-slate-800">{order.pickupAddress}</p>
                            {order.pickupInstructions && <p className="mt-1 text-xs text-slate-500">Pickup instructions: {order.pickupInstructions}</p>}
                          </div>
                        )}
                        {order.deliveryInstructions && (
                          <div className="sm:col-span-2">
                            <p className="text-[11px] uppercase tracking-wide text-slate-500">Delivery instructions</p>
                            <p className="mt-1 font-medium text-slate-800">{order.deliveryInstructions}</p>
                          </div>
                        )}
                      </div>

                      <div className="mt-4 border-t border-slate-200 pt-4">
                        <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Items</div>
                        <div className="space-y-2">
                          {readableItems.map((item) => (
                            <div key={`${order._id}-detail-${item.itemId || item.name}`} className="flex items-center justify-between gap-4 text-sm">
                              <span className="flex items-center gap-3 text-slate-700">
                                {item.image && <img src={item.image} alt="" className="h-12 w-12 rounded-lg object-cover" />}
                                <span>{item.quantity || 1} × {item.name || "Item"}{item.variant && <span className="mt-1 block text-xs text-slate-500">{[item.variant.size, item.variant.colour, item.variant.sku].filter(Boolean).join(" · ")}</span>}</span>
                              </span>
                              <span className="font-medium text-slate-900">{formatMoney(item.total ?? item.price * (item.quantity || 1))}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {canCancelOrder(order) && (
                        <div className="mt-4 border-t border-slate-200 pt-3">
                          <button
                            type="button"
                            onClick={() => setCancelTargetOrder(order)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 cursor-pointer"
                          >
                            <XCircle size={14} />
                            Cancel Order
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {!isExpanded && (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setExpandedOrderId((current) => (current === order._id ? null : order._id));
                      }}
                      className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-slate-600 transition hover:text-slate-900"
                    >
                      View details
                      <ChevronDown size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
      <BottomNavbar />

      <OrderActionModal
        open={Boolean(cancelTargetOrder)}
        mode="cancel"
        role="seller"
        order={cancelTargetOrder}
        submitting={cancelling}
        onClose={() => setCancelTargetOrder(null)}
        onConfirm={handleCancelConfirm}
      />
    </div>
  );
};

export default Orders;
