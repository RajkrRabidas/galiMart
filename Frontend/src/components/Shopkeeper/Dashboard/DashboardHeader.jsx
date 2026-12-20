import { useAuth } from "../../../context/AuthContext";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Bell, Search, Store } from "lucide-react";
import { useNavigate } from "react-router-dom";
import ProgressButton from "../../ui/ProgressButton";

const DashboardHeader = ({
  isOpen,
  onToggleOpen,
  loading,
  shop,
  pendingOrderCount = 0,
  title = "Dashboard",
  subtitle,
  hideStatusCard = false,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...  ⌘K",
  action,
}) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [greeting, setGreeting] = useState("");
  const [compactHeader, setCompactHeader] = useState(false);
  const [search, setSearch] = useState(searchValue || "");

  useEffect(() => {
    if (searchValue !== undefined) setSearch(searchValue);
  }, [searchValue]);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 18) setGreeting("Good afternoon");
    else setGreeting("Good evening");
  }, []);

  useEffect(() => {
    const handleScroll = () => setCompactHeader(window.scrollY > 80);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const shopName = shop?.name || "Your Shop";
  const ownerName = user?.name || user?.fullName || user?.email || "Store Admin";
  const ownerInitial = String(ownerName).trim().charAt(0).toUpperCase() || "S";

  const handleSearch = (event) => {
    event.preventDefault();
    const query = search.trim();
    if (onSearchChange) {
      onSearchChange(query);
      return;
    }
    navigate(query ? `/seller/products?search=${encodeURIComponent(query)}` : "/seller/products");
  };

  return (
    <motion.div
      animate={{ y: compactHeader ? -2 : 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 30 }}
      className="mb-8"
    >
      <motion.header
        animate={{
          borderRadius: compactHeader ? 18 : 0,
          marginTop: compactHeader ? 8 : 0,
          boxShadow: compactHeader
            ? "0 12px 32px rgba(15,23,42,0.10)"
            : "0 1px 0 rgba(15,23,42,0.06)",
        }}
        transition={{ duration: 0.22 }}
        className={`${compactHeader ? "sticky top-2 z-40" : "relative"} -mx-4 overflow-hidden border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6`}
      >
        <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto] items-center md:grid-cols-[minmax(150px,1fr)_minmax(180px,1.1fr)_minmax(250px,1fr)]">
          <button
            type="button"
            onClick={() => navigate("/seller/dashboard")}
            className="flex min-w-0 items-center gap-2 text-left"
            aria-label="Go to seller dashboard"
          >
            {shop?.image ? (
              <img
                src={shop.image}
                alt=""
                className="h-8 w-8 rounded-lg object-cover"
              />
            ) : (
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
                <Store size={17} />
              </span>
            )}
            <span className="truncate text-sm font-extrabold text-slate-900 sm:text-base">
              {shopName}
            </span>
          </button>

          <div className="hidden border-l border-slate-200 pl-5 md:block">
            <h1 className="text-base font-extrabold leading-tight text-slate-900 sm:text-lg">
              {title}
            </h1>
            <p className="mt-0.5 hidden text-xs text-slate-500 sm:block">
              {subtitle || (greeting ? `${greeting}, here's your shop overview` : "Your shop overview")}
            </p>
          </div>

          <div className="flex items-center justify-end gap-2">
            <form onSubmit={handleSearch} className="hidden md:block">
              <label className="relative block">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    onSearchChange?.(event.target.value);
                  }}
                  placeholder={searchPlaceholder}
                  className="h-9 w-44 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-700 outline-none transition focus:w-52 focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-100 lg:w-52"
                />
              </label>
            </form>

            <button
              type="button"
              onClick={() => navigate("/seller/orders")}
              className="relative hidden h-9 w-9 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 sm:grid"
              aria-label="View seller orders"
            >
              <Bell size={18} />
              {pendingOrderCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border-2 border-white bg-emerald-500" />
              )}
            </button>

            {action}

            <button
              type="button"
              onClick={() => navigate("/seller/profile")}
              className="ml-1 flex items-center gap-2 rounded-xl px-1 py-1 text-left transition hover:bg-slate-50"
              aria-label="Open store profile"
            >
              <span className="hidden text-right lg:block">
                <span className="block max-w-28 truncate text-xs font-bold text-slate-800">
                  {shopName}
                </span>
                <span className="block text-[10px] text-slate-500">
                  {isOpen ? "Store Open" : "Store Closed"}
                </span>
              </span>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-900 text-sm font-bold text-white ring-2 ring-white shadow-sm">
                {shopName?.[0]?.toUpperCase() || ownerInitial}
              </span>
            </button>
          </div>
        </div>
      </motion.header>

      {/* Shop Open/Close Status - Mobile friendly */}
      {!hideStatusCard && <motion.div
        animate={{
          paddingTop: compactHeader ? 10 : 16,
          paddingBottom: compactHeader ? 10 : 16,
          boxShadow: compactHeader
            ? "0 10px 30px rgba(15,23,42,0.10)"
            : "0 1px 2px rgba(15,23,42,0.03)",
        }}
        transition={{ duration: 0.22 }}
        className={`${compactHeader ? "sticky top-2 z-30" : ""} mt-6 flex items-center justify-between bg-white rounded-lg px-4 border border-gray-100`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-3 h-3 rounded-full ${isOpen ? "bg-green-500" : "bg-red-500"}`}
          ></div>
          <span className={`font-medium ${isOpen ? "text-green-600" : "text-red-600"}`}>
            {isOpen ? "Shop is Open" : "Shop is Closed"}
          </span>
        </div>

        <ProgressButton
          onClick={onToggleOpen}
          disabled={loading}
          loading={loading}
          loadingText="Updating..."
          className={`px-4 py-2 rounded-lg font-medium text-sm transition cursor-pointer ${
            isOpen
              ? "bg-red-50 text-red-600 hover:bg-red-100"
              : "bg-green-50 text-green-600 hover:bg-green-100"
          } disabled:opacity-50`}
        >
          {isOpen ? "Close" : "Open"}
        </ProgressButton>
      </motion.div>}
    </motion.div>
  );
};

export default DashboardHeader;
