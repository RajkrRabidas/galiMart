import {
  House,
  Package,
  ShoppingCart,
  User,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useCart } from "../../context/CartContext";

const BottomNavbar = () => {
  const { cartItems } = useCart();
  const reduceMotion = useReducedMotion();
  const cartCount = cartItems.reduce((sum, item) => sum + (item.quantity || 0), 0);

  const navItems = [
    {
      name: "Home",
      icon: House,
      path: "/home",
    },
    {
      name: "Cart",
      icon: ShoppingCart,
      path: "/cart",
    },
    {
      name: "Orders",
      icon: Package, 
      path: "/orders",
    },
    {
      name: "Profile",
      icon: User,
      path: "/profile",
    },
  ];

  return (
    <div
      className="
        fixed
        bottom-3
        left-1/2
        -translate-x-1/2
        w-[94%]
        max-w-md
        z-50
      "
      style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))" }}
    >
      <div
        className="
          bg-white/90
          backdrop-blur-2xl
          rounded-[22px]
          shadow-[0_12px_30px_rgba(15,23,42,0.14)]
          border
          border-[#EAE4D8]
          px-2
          py-1.5
          flex
          justify-between
          items-center
        "
      >
        {navItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.name}
              to={item.path}
              className="flex-1"
            >
              {({ isActive }) => (
  <motion.div
    className="relative flex flex-col items-center justify-center py-2"
  >
    {isActive && (
      <motion.div
        initial={{ opacity: 0, scale: 0.88 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.88 }}
        transition={{
          duration: 0.16,
          ease: "easeOut",
        }}
        className="
          absolute
          inset-0
          rounded-xl
          bg-[#173B25]
        "
      />
    )}

    <motion.div
      className={`relative z-10 flex flex-col items-center ${
        isActive
          ? "text-white"
          : "text-gray-500"
      }`}
      animate={{
        scale: isActive ? 1.12 : 1,
      }}
    >
      <div
        className="relative"
        data-cart-animation-target={item.name === "Cart" ? "" : undefined}
      >
        <Icon size={22} />
        {item.name === "Cart" && cartCount > 0 && (
          <motion.span
            key={cartCount}
            initial={reduceMotion ? false : { scale: 0.75 }}
            animate={reduceMotion ? { scale: 1 } : { scale: [0.75, 1.16, 1] }}
            transition={{ duration: 0.32, ease: "easeOut" }}
            className="absolute -right-2 -top-2 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[#E85D26] px-1 text-[10px] font-bold text-white shadow-sm"
          >
            {cartCount > 9 ? "9+" : cartCount}
          </motion.span>
        )}
      </div>
      <span className="text-xs mt-1">
        {item.name}
      </span>
    </motion.div>
  </motion.div>
)}
            </NavLink>
          );
        })}
      </div>
    </div>
  );
};

export default BottomNavbar;
