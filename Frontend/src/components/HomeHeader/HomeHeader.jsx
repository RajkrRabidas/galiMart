import { Bell, ChevronDown, MapPin, ShoppingCart } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useEffect, useState } from "react";

const HomeHeader = () => {

  const { city, location } = useAuth();
  const { cartItems } = useCart();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [compactHeader, setCompactHeader] = useState(false);
  const cartCount = cartItems.reduce((sum, item) => sum + (item.quantity || 0), 0);
  const deliveryAddress = location?.formattedAddress || "Set your delivery address";

  useEffect(() => {
    const handleScroll = () => setCompactHeader(window.scrollY > 120);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <motion.header
    initial={{ opacity: 0, y: -20 }}
    animate={{
      opacity: 1,
      y: 0,
      borderBottomLeftRadius: compactHeader ? 12 : 22,
      borderBottomRightRadius: compactHeader ? 12 : 22,
    }}
    transition={{ duration: 0.35 }}
    className={`customer-header relative overflow-hidden px-4 text-white shadow-[0_18px_50px_rgba(15,23,42,0.14)] transition-all duration-300 sm:px-6 ${
      compactHeader ? "sticky top-0 z-40 pb-3 pt-3" : "pb-10 pt-4 sm:pb-20"
    }`}
  >
    <div className="absolute right-0 top-0 h-56 w-56 -translate-y-1/2 translate-x-1/3 rounded-full bg-white/10 blur-3xl" />
    <div className="absolute left-0 top-20 h-40 w-40 -translate-x-1/3 rounded-full bg-white/10 blur-3xl" />

    <div className="relative mx-auto flex h-12 max-w-[1200px] items-center justify-between">
      <button
        type="button"
        onClick={() => navigate("/addresses")}
        className="flex min-w-0 items-center gap-2 text-left text-sm font-semibold text-[#EEF8F0] transition hover:text-white cursor-pointer"
        aria-label="Change delivery address"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10">
          <MapPin size={17} fill="currentColor" />
        </span>
        <span className="min-w-0">
          <span className="block text-[10px] font-medium text-white/70">Delivering to</span>
          <span className="flex max-w-[210px] items-center gap-1 sm:max-w-[360px]">
            <span className="truncate text-sm font-bold">{city || "Your location"}</span>
            <ChevronDown size={13} className="shrink-0 text-white/70" />
          </span>
          <span className="hidden truncate text-[10px] text-white/60 sm:block">{deliveryAddress}</span>
        </span>
      </button>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => navigate("/notifications")}
          aria-label="Notifications"
          className="relative grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 transition-transform duration-200 hover:scale-105 cursor-pointer"
        >
          <Bell size={18} />
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border-2 border-[#173B25] bg-[#F59E0B]" />
        </button>
        <Link
          to="/cart"
          aria-label={`Cart with ${cartCount} items`}
          className="relative grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 transition-transform duration-200 hover:scale-105 cursor-pointer"
        >
          <ShoppingCart size={18} data-cart-animation-target="" />
          {cartCount > 0 && (
            <motion.span
              key={cartCount}
              initial={reduceMotion ? false : { scale: 0.75 }}
              animate={reduceMotion ? { scale: 1 } : { scale: [0.75, 1.16, 1] }}
              transition={{ duration: 0.32, ease: "easeOut" }}
              className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#E85D26] px-1 text-[10px] font-bold text-white ring-2 ring-[#173B25]"
            >
              {cartCount > 99 ? "99+" : cartCount}
            </motion.span>
          )}
        </Link>
      </div>
    </div>

    

    
  </motion.header>
  )
}

export default HomeHeader