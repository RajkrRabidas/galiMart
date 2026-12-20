import BottomNavbar from "../../components/BottomNavbar/BottomNavbar";
import OrderCard from "../../components/Orders/OrderCard";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Package,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { fetchMyOrders } from "../../api/orderApi";

const Orders = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");

  useEffect(() => {
    let isMounted = true;

    const loadOrders = async () => {
      try {
        const response = await fetchMyOrders();
        if (isMounted) setOrders(response.orders || []);
      } catch (requestError) {
        console.error("Unable to fetch customer orders:", requestError);
        if (isMounted) setError("Unable to load your orders. Please try again.");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadOrders();
    return () => {
      isMounted = false;
    };
  }, []);

  const totalOrders = orders.length;
  const deliveredOrders = orders.filter(
    (order) => order.status?.toLowerCase() === "delivered",
  ).length;
  const processingOrders = orders.filter(
    (order) => !["delivered", "cancelled"].includes(order.status?.toLowerCase()),
  ).length;

  const filteredOrders =
    selectedFilter === "all"
      ? orders
      : selectedFilter === "delivered"
        ? orders.filter((order) => order.status?.toLowerCase() === "delivered")
        : orders.filter(
            (order) =>
              !["delivered", "cancelled"].includes(order.status?.toLowerCase()),
          );

  const summaryCards = [
    { label: "Total Orders", count: totalOrders, icon: Package, color: "green" },
    { label: "Processing", count: processingOrders, icon: Clock3, color: "orange" },
    { label: "Delivered", count: deliveredOrders, icon: CheckCircle2, color: "green" },
  ];

  const filters = [
    { id: "all", label: "All Orders" },
    { id: "active", label: "Processing" },
    { id: "delivered", label: "Delivered" },
  ];

  return (
    <div className="min-h-screen bg-[#FFF9ED] text-[#26352A]">
      <main className="mx-auto max-w-5xl px-4 pb-32 pt-5 sm:px-6 sm:pt-8">
        <header className="relative mb-7 overflow-hidden rounded-[28px] bg-[#F8F1E3] px-4 py-5 sm:mb-8 sm:px-6 sm:py-6">
          <svg
            aria-hidden="true"
            viewBox="0 0 160 160"
            className="pointer-events-none absolute -right-4 -top-8 h-40 w-40 text-[#A6B99A]/25 sm:right-6"
            fill="none"
          >
            <path d="M37 139C42 91 62 49 127 17" stroke="currentColor" strokeWidth="2" />
            <path d="M54 102C35 89 29 75 29 57c20 7 31 19 34 36M73 70c-2-22 4-36 19-51 8 18 7 34-4 51m-1 35c18-15 33-18 54-13-12 17-27 24-48 21" fill="currentColor" />
          </svg>

          <div className="relative flex items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#EEE4D2] text-[#173B25] transition hover:bg-[#E5D9C3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B25]"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-black tracking-tight text-[#173B25] sm:text-3xl">
                My Orders
              </h1>
              <p className="mt-1 text-xs text-[#778276] sm:text-sm">
                Track and manage your orders in one place
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/cart")}
              aria-label="Open shopping cart"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/80 text-[#173B25] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B25]"
            >
              <ShoppingCart size={20} />
            </button>
          </div>
        </header>

        {!loading && !error && (
          <>
            <section aria-label="Order summary" className="mb-6 overflow-x-auto pb-1">
              <div className="grid min-w-[360px] grid-cols-3 gap-2 sm:min-w-0 sm:gap-4">
                {summaryCards.map(({ label, count, icon: Icon, color }) => (
                  <article
                    key={label}
                    className="flex min-h-[132px] flex-col items-center justify-center rounded-[20px] border border-[#EAE4D8] bg-white px-2 py-4 text-center shadow-[0_4px_14px_rgba(38,53,42,0.04)] sm:min-h-[148px] sm:rounded-[24px]"
                  >
                    <span
                      className={`grid h-10 w-10 place-items-center rounded-full text-white ${
                        color === "orange" ? "bg-[#E85D26]" : "bg-[#218653]"
                      }`}
                    >
                      <Icon size={19} />
                    </span>
                    <p className="mt-2 text-2xl font-black leading-none text-[#173B25] sm:text-3xl">
                      {count}
                    </p>
                    <p className="mt-1 text-[10px] font-semibold leading-4 text-[#778276] sm:text-xs">
                      {label}
                    </p>
                  </article>
                ))}
              </div>
            </section>

            <nav aria-label="Filter orders" className="mb-6 flex gap-2 overflow-x-auto pb-1">
              {filters.map((filter) => {
                const active = selectedFilter === filter.id;

                return (
                  <button
                    key={filter.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedFilter(filter.id)}
                    className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B25] ${
                      active
                        ? "bg-[#173B25] text-white"
                        : "border border-[#EAE4D8] bg-[#FFFDF8] text-[#59665B] hover:border-[#B9C9B6]"
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </nav>
          </>
        )}

        <section aria-live="polite" className="space-y-4 sm:space-y-5">
          {loading ? (
            Array.from({ length: 2 }).map((_, index) => (
              <div
                key={index}
                className="h-64 animate-pulse rounded-[24px] border border-[#EAE4D8] bg-white/70"
              />
            ))
          ) : error ? (
            <div className="rounded-[24px] border border-red-200 bg-white px-6 py-14 text-center">
              <p className="text-lg font-bold text-[#26352A]">Unable to load your orders</p>
              <p className="mt-2 text-sm text-[#778276]">{error}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#173B25] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245536]"
              >
                <RefreshCw size={16} />
                Try again
              </button>
            </div>
          ) : filteredOrders.length > 0 ? (
            filteredOrders.map((order) => (
              <OrderCard key={order._id || order.id} order={order} />
            ))
          ) : (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-[24px] border border-[#EAE4D8] bg-white px-6 py-12 text-center">
              <div className="relative grid h-28 w-28 place-items-center rounded-full bg-[#F8F1E3]">
                <span className="absolute right-4 top-3 h-2.5 w-2.5 rounded-full bg-[#E85D26]" />
                <ShoppingBag size={49} strokeWidth={1.5} className="text-[#218653]" />
                <span className="absolute bottom-4 left-4 h-2 w-2 rounded-full bg-[#D9C9A9]" />
              </div>
              <h2 className="mt-5 text-2xl font-black text-[#173B25]">No More Orders</h2>
              <p className="mt-2 text-sm text-[#778276]">
                Start ordering from your favourite store!
              </p>
              <button
                type="button"
                onClick={() => navigate("/home")}
                className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#173B25] px-6 text-sm font-bold text-white transition hover:bg-[#245536] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B25]"
              >
                Explore Restaurants
                <ArrowRight size={16} />
              </button>
            </div>
          )}
        </section>
      </main>

      <BottomNavbar />
    </div>
  );
};

export default Orders;
