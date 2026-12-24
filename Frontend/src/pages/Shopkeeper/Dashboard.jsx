import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  BarChart3,
  Bell,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Package,
  Search,
  Settings,
  ShoppingBag,
  Store,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../../api/axios";
import { fetchShopOrders } from "../../api/orderApi";
import { getMenuItems } from "../../api/menuApi";
import { useSocket } from "../../context/SocketContext";
import { useAuth } from "../../context/AuthContext";
import notificationSound from "../../assets/notification.wav";
import { createNotificationPlayer } from "../../utils/notificationSound";
import BottomNavbar from "../../components/Shopkeeper/BottomNavbar";

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const statusStyles = {
  placed: "bg-blue-50 text-blue-700",
  accepted: "bg-sky-50 text-sky-700",
  preparing: "bg-amber-50 text-amber-700",
  ready_for_rider: "bg-violet-50 text-violet-700",
  rider_assigned: "bg-indigo-50 text-indigo-700",
  picked_up: "bg-cyan-50 text-cyan-700",
  delivered: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-rose-50 text-rose-700",
};

const statusLabels = {
  placed: "New",
  accepted: "Accepted",
  preparing: "Preparing",
  ready_for_rider: "Ready",
  rider_assigned: "Rider assigned",
  picked_up: "Picked up",
  delivered: "Completed",
  cancelled: "Cancelled",
};

const Dashboard = () => {
  const navigate = useNavigate();
  const socket = useSocket();
  const { user } = useAuth();
  const notificationPlayerRef = useRef(null);
  const [shop, setShop] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [chartRange, setChartRange] = useState("week");
  const [search, setSearch] = useState("");

  if (notificationPlayerRef.current == null) {
    notificationPlayerRef.current = createNotificationPlayer(notificationSound);
  }

  useEffect(() => {
    const unlock = () => notificationPlayerRef.current?.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      notificationPlayerRef.current?.destroy();
    };
  }, []);

  const fetchOrders = async (shopId) => {
    if (!shopId) {
      setOrdersLoading(false);
      return;
    }
    try {
      setOrdersLoading(true);
      const response = await fetchShopOrders(shopId);
      const data = response?.orders ?? response?.data ?? response ?? [];
      setOrders(Array.isArray(data) ? data : []);

      try {
        const balanceResponse = await api.get("/shops/my-balance");
        setBalance(Number(balanceResponse.data?.balance) || 0);
      } catch (error) {
        console.error("Error fetching balance:", error);
      }
    } catch (error) {
      console.error("Error fetching orders:", error);
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const loadShop = async () => {
      try {
        const response = await api.get("/shops/my-shop");
        const shopData = response.data?.shop ?? response.data ?? null;
        if (!active) return;
        setShop(shopData);
        if (shopData?._id) localStorage.setItem("shopId", shopData._id);
        else localStorage.removeItem("shopId");
      } catch (error) {
        if (!active) return;
        console.error("Error fetching shop:", error);
        setShop(null);
        localStorage.removeItem("shopId");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadShop();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!shop?._id) return undefined;
    let active = true;
    const loadShopData = async () => {
      const [ordersResult, productsResult, balanceResult] = await Promise.allSettled([
        fetchShopOrders(shop._id),
        getMenuItems(shop._id),
        api.get("/shops/my-balance"),
      ]);
      if (!active) return;

      if (ordersResult.status === "fulfilled") {
        const data = ordersResult.value?.orders ?? ordersResult.value?.data ?? ordersResult.value ?? [];
        setOrders(Array.isArray(data) ? data : []);
      } else {
        console.error("Error fetching orders:", ordersResult.reason);
        setOrders([]);
      }

      if (productsResult.status === "fulfilled") {
        const data = productsResult.value?.menuItems ?? productsResult.value?.items ?? [];
        setProducts(Array.isArray(data) ? data : []);
      } else {
        console.error("Error fetching products:", productsResult.reason);
        setProducts([]);
      }

      if (balanceResult.status === "fulfilled") {
        setBalance(Number(balanceResult.value.data?.balance) || 0);
      } else {
        console.error("Error fetching balance:", balanceResult.reason);
      }

      setOrdersLoading(false);
    };
    loadShopData();
    return () => {
      active = false;
    };
  }, [shop?._id]);

  useEffect(() => {
    if (!socket || !shop?._id) return undefined;
    const refresh = () => fetchOrders(shop._id);
    const handleNew = () => {
      refresh();
      notificationPlayerRef.current?.play();
    };
    socket.on("order:new", handleNew);
    socket.on("order:updated", refresh);
    socket.on("order:rider_assigned", refresh);
    socket.on("order:cancelled", refresh);
    return () => {
      socket.off("order:new", handleNew);
      socket.off("order:updated", refresh);
      socket.off("order:rider_assigned", refresh);
      socket.off("order:cancelled", refresh);
    };
  }, [socket, shop?._id]);

  const toggleShop = async () => {
    if (!shop?._id) return;
    if (shop.status !== "approved") {
      toast.error("Your shop must be approved before it can be opened.");
      return;
    }
    try {
      setLoading(true);
      const nextStatus = !shop.isOpen;
      const { data } = await api.put(`/shops/update-shop-status/${shop._id}`, { status: nextStatus });
      const updated = data?.data ?? data?.shop ?? { ...shop, isOpen: nextStatus };
      setShop(updated);
      toast.success(`Shop is now ${updated.isOpen ? "Open" : "Closed"}`);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to update shop status");
    } finally {
      setLoading(false);
    }
  };

  const metrics = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const todayCompleted = orders.filter(
      (order) => order.status === "delivered" && new Date(order.createdAt) >= start
    );
    const delivered = orders.filter((order) => order.status === "delivered");
    const grossSales = delivered.reduce((sum, order) => sum + Number(order.totalAmount || 0), 0);
    const pending = orders.filter((order) =>
      ["placed", "accepted", "preparing", "ready_for_rider", "rider_assigned", "picked_up"].includes(order.status)
    ).length;
    const preparing = orders.filter((order) => order.status === "preparing").length;
    const completed = delivered.length;
    const todaySales = todayCompleted.reduce((sum, order) => sum + Number(order.totalAmount || 0), 0);
    const averageOrder = completed ? grossSales / completed : 0;
    const stockField = ["groceries", "fashion", "medicine", "electronics"].includes(shop?.shopType);
    const lowStock = stockField
      ? products.filter((product) => product.isAvailable && Number(product.stock) > 0 && Number(product.stock) < 5).length
      : 0;
    return { todaySales, totalOrders: orders.length, pending, preparing, completed, averageOrder, lowStock };
  }, [orders, products, shop?.shopType]);

  const chartData = useMemo(() => {
    const days = chartRange === "month" ? 30 : chartRange === "day" ? 1 : 7;
    const delivered = orders.filter((order) => order.status === "delivered");
    const buckets = [];
    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - offset);
      const next = new Date(date);
      next.setDate(next.getDate() + 1);
      const sales = delivered
        .filter((order) => {
          const created = new Date(order.createdAt);
          return created >= date && created < next;
        })
        .reduce((sum, order) => sum + Number(order.totalAmount || 0), 0);
      buckets.push({
        name: date.toLocaleDateString("en-IN", days === 1 ? { hour: "2-digit" } : { weekday: "short" }),
        sales,
      });
    }
    return buckets;
  }, [orders, chartRange]);

  const bestSellers = useMemo(() => {
    const totals = new Map();
    orders.forEach((order) => {
      (order.items || []).forEach((item) => {
        const name = item.name || "Item";
        const quantity = Number(item.quantity || 1);
        totals.set(name, (totals.get(name) || 0) + quantity);
      });
    });
    return [...totals.entries()]
      .map(([name, quantity]) => ({ name, quantity }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);
  }, [orders]);

  const lowStockProducts = useMemo(
    () =>
      products
        .filter((product) => Number(product.stock) >= 0 && Number(product.stock) < 5)
        .slice(0, 5),
    [products]
  );

  if (loading && !shop) {
    return (
      <div className="min-h-screen bg-[#f4f7f4] p-6">
        <div className="mx-auto max-w-[1500px] animate-pulse space-y-5">
          <div className="h-16 rounded-2xl bg-white" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="h-28 rounded-2xl bg-white" />
            ))}
          </div>
          <div className="h-80 rounded-2xl bg-white" />
        </div>
        <BottomNavbar />
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f7f4] px-4 pb-24">
        <div className="max-w-md rounded-3xl border border-[#EAE4D8] bg-white p-8 text-center shadow-sm">
          <Store className="mx-auto text-[#173B25]" size={38} />
          <h1 className="mt-4 text-xl font-bold text-[#26352A]">Create your shop</h1>
          <p className="mt-2 text-sm text-[#778276]">You need a verified shop before managing your business.</p>
          <Link to="/seller/create-shop" className="mt-5 inline-flex rounded-xl bg-[#173B25] px-5 py-3 text-sm font-bold text-white">
            Create shop
          </Link>
        </div>
        <BottomNavbar />
      </div>
    );
  }

  const pendingCount = metrics.pending;
  const greetingHour = new Date().getHours();
  const greeting = greetingHour < 12 ? "Good morning" : greetingHour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="min-h-screen bg-[#f4f7f4] text-[#26352A] lg:flex">
      <main className="min-w-0 flex-1 pb-24">
        <header className="sticky top-0 z-30 border-b border-[#EAE4D8] bg-white/95 px-3 py-2.5 backdrop-blur-xl sm:px-4 sm:py-3 lg:px-6">
          <div className="mx-auto flex max-w-[1500px] items-center gap-1.5 sm:gap-3">
            <button type="button" onClick={() => navigate("/seller/dashboard")} className="flex min-w-0 flex-1 items-center gap-2 text-left sm:hidden" aria-label="GaliMart seller dashboard">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#173B25] text-[10px] font-black text-white">GM</span>
              <span className="truncate text-xs font-bold text-[#26352A]">{shop.name}</span>
            </button>
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-bold text-[#26352A]">{shop.name}</p>
            </div>

            <label className="relative mx-auto hidden w-full max-w-md md:block">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#778276]" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") navigate(`/seller/products?search=${encodeURIComponent(search.trim())}`);
                }}
                placeholder="Search products, orders..."
                className="h-10 w-full rounded-xl border border-[#EAE4D8] bg-[#f8faf8] pl-10 pr-3 text-sm outline-none focus:border-[#173B25] focus:ring-4 focus:ring-emerald-100"
              />
            </label>

            <button type="button" onClick={() => navigate("/seller/orders")} className="relative grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#EAE4D8] text-[#778276] sm:h-10 sm:w-10 sm:rounded-xl" aria-label={`Orders and notifications${pendingCount ? `, ${pendingCount} active orders` : ""}`}>
              <Bell size={18} />
              {pendingCount > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#F59E0B]" />}
            </button>

            <button type="button" onClick={toggleShop} disabled={loading} aria-label={`Set shop ${shop.isOpen ? "closed" : "open"}`} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#EAE4D8] px-2 py-1.5 text-[10px] font-bold sm:gap-2 sm:rounded-xl sm:px-2.5 sm:py-2 sm:text-xs">
              <span className={`h-2 w-2 rounded-full ${shop.isOpen ? "bg-emerald-500" : "bg-slate-400"}`} />
              <span className="hidden sm:inline">{shop.isOpen ? "Open" : "Closed"}</span>
            </button>

            <button type="button" onClick={() => navigate("/seller/profile")} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#173B25] text-xs font-bold text-white sm:h-10 sm:w-10 sm:text-sm" aria-label="Open seller profile">
              {shop.name?.[0]?.toUpperCase() || "S"}
            </button>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] px-3 pt-4 sm:px-6 sm:pt-5 lg:px-7">
          <section className="mb-4 flex items-end justify-between gap-2 sm:mb-5 sm:gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#778276] sm:text-xs sm:tracking-[0.15em]">
                {greeting}, {user?.fullName || user?.name || "there"}
              </p>
              <h1 className="mt-1 text-xl font-black tracking-tight text-[#26352A] sm:text-3xl">Business overview</h1>
              <p className="mt-1 text-[11px] text-[#778276] sm:text-sm">
                {shop.status === "approved" ? "Verified shop · " : "Verification pending · "}
                {shop.isOpen ? "Taking orders" : "Currently closed"}
              </p>
            </div>
            <button type="button" onClick={() => navigate("/seller/orders")} className="shrink-0 rounded-lg bg-[#173B25] px-2.5 py-2 text-[10px] font-bold text-white transition hover:bg-[#245536] sm:rounded-xl sm:px-4 sm:py-2.5 sm:text-sm">
              <span className="sm:hidden">Orders ({pendingCount})</span>
              <span className="hidden sm:inline">Manage orders</span>
            </button>
          </section>

          <section className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 xl:grid-cols-6">
            {[
              { label: "Today's sales", value: money(metrics.todaySales), icon: CircleDollarSign, bg: "bg-emerald-50", color: "text-emerald-700" },
              { label: "Total orders", value: metrics.totalOrders, icon: ShoppingBag, bg: "bg-blue-50", color: "text-blue-700" },
              { label: "Pending", value: metrics.pending, icon: Clock3, bg: "bg-amber-50", color: "text-amber-700" },
              { label: "Preparing", value: metrics.preparing, icon: Package, bg: "bg-orange-50", color: "text-orange-700" },
              { label: "Completed", value: metrics.completed, icon: TrendingUp, bg: "bg-teal-50", color: "text-teal-700" },
              { label: "Avg. order", value: money(metrics.averageOrder), icon: BarChart3, bg: "bg-violet-50", color: "text-violet-700" },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.label} className="rounded-2xl border border-[#EAE4D8] bg-white p-3 shadow-[0_1px_2px_rgba(38,53,42,0.04)] sm:p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[11px] font-semibold leading-4 text-[#778276] sm:text-xs">{card.label}</p>
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg sm:h-9 sm:w-9 sm:rounded-xl ${card.bg} ${card.color}`}><Icon size={16} /></span>
                  </div>
                  {ordersLoading ? <div className="mt-2 h-7 w-20 animate-pulse rounded bg-slate-100 sm:mt-3" /> : <p className="mt-2 text-lg font-black tracking-tight text-[#26352A] sm:mt-3 sm:text-xl">{card.value}</p>}
                </div>
              );
            })}
          </section>

          <section className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,.75fr)]">
            <div className="rounded-2xl border border-[#EAE4D8] bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Sales overview</h2>
                  <p className="mt-1 text-xs text-[#778276]">Completed order sales</p>
                </div>
                <div className="flex rounded-lg border border-[#EAE4D8] bg-[#f8faf8] p-1">
                  {[
                    ["day", "Day"],
                    ["week", "Week"],
                    ["month", "Month"],
                  ].map(([value, label]) => (
                    <button key={value} type="button" onClick={() => setChartRange(value)} className={`rounded-md px-2.5 py-1.5 text-[11px] font-bold ${chartRange === value ? "bg-[#173B25] text-white" : "text-[#778276]"}`}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-3 h-48 sm:mt-4 sm:h-60">
                {chartData.every((item) => item.sales === 0) ? (
                  <div className="flex h-full items-center justify-center text-sm text-[#778276]">No completed sales in this period</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                      <CartesianGrid stroke="#EAE4D8" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: "#778276", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: "#778276", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip formatter={(value) => [money(value), "Sales"]} />
                      <Line type="monotone" dataKey="sales" stroke="#173B25" strokeWidth={3} dot={{ r: 3, fill: "#F59E0B", strokeWidth: 0 }} activeDot={{ r: 5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#EAE4D8] bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Best sellers</h2>
                <Link to="/seller/products" className="text-xs font-bold text-[#245536]">View all</Link>
              </div>
              <div className="mt-4 space-y-4">
                {bestSellers.length === 0 ? (
                  <p className="rounded-xl bg-[#f8faf8] py-7 text-center text-sm text-[#778276] sm:py-10">No sales data yet</p>
                ) : bestSellers.map((item, index) => {
                  const max = bestSellers[0]?.quantity || 1;
                  return (
                    <div key={item.name}>
                      <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                        <span className="truncate font-semibold"><span className="mr-2 text-[#778276]">{index + 1}</span>{item.name}</span>
                        <span className="shrink-0 text-[#778276]">{item.quantity} sold</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#edf1ed]">
                        <div className="h-full rounded-full bg-[#173B25]" style={{ width: `${Math.max(8, (item.quantity / max) * 100)}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,.75fr)]">
            <div className="overflow-hidden rounded-2xl border border-[#EAE4D8] bg-white">
              <div className="flex items-center justify-between px-4 py-4 sm:px-5">
                <div>
                  <h2 className="text-base font-bold">Recent orders</h2>
                  <p className="mt-1 text-xs text-[#778276]">Latest customer activity</p>
                </div>
                <button type="button" onClick={() => navigate("/seller/orders")} className="text-xs font-bold text-[#245536]">View all</button>
              </div>
              <div className="divide-y divide-[#EAE4D8] md:hidden">
                {ordersLoading ? (
                  <p className="px-4 py-8 text-center text-sm text-[#778276]">Loading orders...</p>
                ) : orders.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-[#778276]">No orders yet</p>
                ) : [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5).map((order) => (
                  <button
                    key={order._id}
                    type="button"
                    onClick={() => navigate("/seller/orders")}
                    className="w-full px-4 py-3 text-left transition hover:bg-[#fafbf9]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#26352A]">
                          {order.customerName || order.userName || "Customer"}
                        </p>
                        <p className="mt-0.5 text-[10px] text-[#778276]">
                          #{order._id?.slice(-6).toUpperCase()} · {order.createdAt ? new Date(order.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "Recent"}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold">{money(order.totalAmount)}</p>
                        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[9px] font-bold ${statusStyles[order.status] || "bg-slate-100 text-slate-700"}`}>
                          {statusLabels[order.status] || order.status}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 truncate text-[11px] text-[#778276]">
                      {(order.items || []).slice(0, 2).map((item) => `${item.quantity || 1}× ${item.name || "Item"}`).join(" · ") || "Order items"}
                    </p>
                  </button>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[700px] text-left">
                  <thead className="border-y border-[#EAE4D8] bg-[#fafbf9] text-[11px] uppercase text-[#778276]">
                    <tr>
                      <th className="px-5 py-3 font-bold">Order</th>
                      <th className="px-3 py-3 font-bold">Customer</th>
                      <th className="px-3 py-3 font-bold">Items</th>
                      <th className="px-3 py-3 font-bold">Payment</th>
                      <th className="px-3 py-3 font-bold">Status</th>
                      <th className="px-5 py-3 text-right font-bold">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE4D8]">
                    {ordersLoading ? (
                      <tr><td colSpan="6" className="px-5 py-10 text-center text-sm text-[#778276]">Loading orders...</td></tr>
                    ) : orders.length === 0 ? (
                      <tr><td colSpan="6" className="px-5 py-10 text-center text-sm text-[#778276]">No orders yet</td></tr>
                    ) : [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5).map((order) => (
                      <tr key={order._id} onClick={() => navigate("/seller/orders")} className="cursor-pointer text-sm hover:bg-[#fafbf9]">
                        <td className="px-5 py-3 font-bold">#{order._id?.slice(-6).toUpperCase()}</td>
                        <td className="px-3 py-3 text-[#778276]">{order.customerName || order.userName || "Customer"}</td>
                        <td className="px-3 py-3 text-[#778276]">{order.items?.length || 0}</td>
                        <td className="px-3 py-3 text-[#778276]">{order.paymentMethod === "cod" ? "COD" : "Online"}</td>
                        <td className="px-3 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusStyles[order.status] || "bg-slate-100 text-slate-700"}`}>{statusLabels[order.status] || order.status}</span></td>
                        <td className="px-5 py-3 text-right font-bold">{money(order.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-[#EAE4D8] bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold">Low stock</h2>
                  <p className="mt-1 text-xs text-[#778276]">{metrics.lowStock} product{metrics.lowStock === 1 ? "" : "s"} need attention</p>
                </div>
                <Link to="/seller/products" className="text-[#778276]"><ChevronRight size={18} /></Link>
              </div>
              <div className="mt-4 space-y-2">
                {lowStockProducts.length === 0 ? (
                  <p className="rounded-xl bg-emerald-50 py-8 text-center text-sm text-emerald-700">No low-stock items</p>
                ) : lowStockProducts.map((product) => (
                  <button key={product._id} type="button" onClick={() => navigate(`/seller/edit-product/${product._id}`)} className="flex w-full items-center justify-between rounded-xl border border-[#EAE4D8] px-3 py-3 text-left hover:bg-[#fafbf9]">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{product.name}</p>
                      <p className="mt-1 text-xs text-[#778276]">Only {Number(product.stock)} left</p>
                    </div>
                    <ChevronRight size={16} className="shrink-0 text-[#778276]" />
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Current balance", value: money(balance), to: "/seller/profile", icon: WalletCards },
              { label: "Manage inventory", value: `${products.length} products`, to: "/seller/products", icon: Package },
              { label: "Pending orders", value: `${metrics.pending} active`, to: "/seller/orders", icon: ShoppingBag },
              { label: "Shop settings", value: shop.isOpen ? "Store open" : "Store closed", to: "/seller/profile", icon: Settings },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <Link key={action.label} to={action.to} className="flex items-center gap-3 rounded-2xl border border-[#EAE4D8] bg-white p-4 shadow-[0_1px_2px_rgba(38,53,42,0.04)] hover:border-[#173B25]/30">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f0f5f1] text-[#173B25]"><Icon size={18} /></span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#778276]">{action.label}</p>
                    <p className="mt-1 truncate text-sm font-bold">{action.value}</p>
                  </div>
                </Link>
              );
            })}
          </section>
        </div>
      </main>

      <BottomNavbar />
    </div>
  );
};

export default Dashboard;
