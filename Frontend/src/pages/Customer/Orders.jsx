import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  RefreshCw,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import BottomNavbar from "../../components/BottomNavbar/BottomNavbar";
import OrderCard from "../../components/Orders/OrderCard";
import { fetchMyOrders } from "../../api/orderApi";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "delivered", label: "Delivered" },
  { id: "returns", label: "Returns" },
  { id: "cancelled", label: "Cancelled" },
];

const Orders = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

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

  const handleOrderUpdated = (updatedOrder) => {
    const updatedId = String(updatedOrder._id || updatedOrder.id);
    setOrders((current) =>
      current.map((order) =>
        String(order._id || order.id) === updatedId
          ? {
              ...order,
              ...updatedOrder,
              items:
                updatedOrder.items?.map((item, idx) => ({
                  ...item,
                  image: item.image || order.items?.[idx]?.image,
                })) || order.items,
            }
          : order,
      ),
    );
  };

  const filteredOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return orders.filter((order) => {
      const status = String(order.status || "").toLowerCase();
      const matchesFilter =
        selectedFilter === "all"
          ? true
          : selectedFilter === "delivered"
            ? status === "delivered"
            : selectedFilter === "cancelled"
              ? status === "cancelled"
              : selectedFilter === "returns"
                ? ["return_requested", "returned"].includes(status) ||
                  ["requested", "approved", "rejected"].includes(
                    order.returnRequest?.status,
                  )
                : !["delivered", "cancelled", "return_requested", "returned"].includes(
                    status,
                  );

      if (!matchesFilter) return false;
      if (!query) return true;

      const shopMatch = String(order.shopName || "").toLowerCase().includes(query);
      const idMatch = String(order._id || order.id || "").toLowerCase().includes(query);
      const itemMatch = (order.items || []).some((item) =>
        String(item.name || "").toLowerCase().includes(query),
      );
      return shopMatch || idMatch || itemMatch;
    });
  }, [orders, selectedFilter, searchQuery]);

  return (
    <div className="min-h-screen bg-[#FFF9ED] text-[#26352A]">
      {/* Minimal top header */}
      <header className="sticky top-0 z-30 border-b border-[#EAE4D8] bg-[#FFF9ED]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-3 sm:px-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="grid h-10 w-10 place-items-center rounded-full text-[#173B25] transition hover:bg-[#F1E9D9] cursor-pointer"
          >
            <ChevronLeft size={23} />
          </button>
          <h1 className="text-[17px] font-bold tracking-tight text-[#173B25]">
            Your Orders
          </h1>
          <div className="w-10" aria-hidden="true" />
        </div>

        {/* Search bar */}
        <div className="mx-auto max-w-3xl px-3 pb-3 pt-1 sm:px-4">
          <div className="flex items-center gap-2.5 rounded-xl border border-[#EAE4D8] bg-white px-3 py-2.5 shadow-[0_2px_8px_rgba(23,59,37,0.05)] focus-within:border-[#218653]">
            <Search size={18} className="shrink-0 text-[#218653]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by shop or item"
              aria-label="Search orders by shop or item"
              className="min-w-0 flex-1 bg-transparent text-sm text-[#26352A] outline-none placeholder:text-[#778276]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="grid h-6 w-6 place-items-center rounded-full text-[#778276] hover:bg-[#F1E9D9] hover:text-[#173B25] cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Compact filter pills */}
          {!loading && !error && orders.length > 0 && (
            <nav
              aria-label="Filter orders"
              className="mt-2.5 flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]"
            >
              {FILTERS.map((filter) => {
                const active = selectedFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedFilter(filter.id)}
                    className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "border-[#173B25] bg-[#173B25] text-white"
                        : "border-[#EAE4D8] bg-white text-[#26352A] hover:border-[#B9C9B6]"
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-3 pb-28 pt-3 sm:px-4 sm:pt-4">
        <section aria-live="polite" className="space-y-3.5">
          {loading ? (
            Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-44 animate-pulse rounded-2xl border border-[#EAE4D8] bg-white/80"
              />
            ))
          ) : error ? (
            <div className="rounded-2xl border border-[#DC4545]/25 bg-white px-6 py-12 text-center shadow-sm">
              <p className="text-base font-bold text-[#26352A]">
                Unable to load your orders
              </p>
              <p className="mt-1.5 text-sm text-[#778276]">{error}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#173B25] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#245536] cursor-pointer"
              >
                <RefreshCw size={15} />
                Try again
              </button>
            </div>
          ) : filteredOrders.length > 0 ? (
            filteredOrders.map((order) => (
              <OrderCard
                key={order._id || order.id}
                order={order}
                onOrderUpdated={handleOrderUpdated}
              />
            ))
          ) : (
            <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-[#EAE4D8] bg-white px-6 py-12 text-center">
              <div className="grid h-20 w-20 place-items-center rounded-full bg-[#F1E9D9] text-[#218653]">
                <ShoppingBag size={36} strokeWidth={1.5} />
              </div>
              <h2 className="mt-4 text-lg font-bold text-[#173B25]">
                {searchQuery || selectedFilter !== "all"
                  ? "No matching orders"
                  : "No orders yet"}
              </h2>
              <p className="mt-1.5 text-sm text-[#778276]">
                {searchQuery || selectedFilter !== "all"
                  ? "Try clearing your search or switching filters."
                  : "Start ordering from your favourite store!"}
              </p>
              {searchQuery || selectedFilter !== "all" ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedFilter("all");
                  }}
                  className="mt-5 inline-flex min-h-10 items-center rounded-xl border border-[#EAE4D8] bg-[#FFF9ED] px-5 text-sm font-semibold text-[#173B25] hover:bg-[#F1E9D9] cursor-pointer"
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate("/home")}
                  className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#173B25] px-6 text-sm font-semibold text-white transition hover:bg-[#245536] cursor-pointer"
                >
                  Explore Shops
                  <ArrowRight size={15} />
                </button>
              )}
            </div>
          )}
        </section>
      </main>

      <BottomNavbar />
    </div>
  );
};

export default Orders;
