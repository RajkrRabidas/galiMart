import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  User,
} from "lucide-react";
import { motion } from "framer-motion";

const BottomNavbar = () => {

  const navItems = [

    {
      name: "Dashboard",
      path: "/seller/dashboard",
      icon: LayoutDashboard,
    },

    {
      name: "Products",
      path: "/seller/products",
      icon: Package,
    },

    {
      name: "Orders",
      path: "/seller/orders",
      icon: ShoppingCart,
    },

    {
      name: "Profile",
      path: "/seller/profile",
      icon: User,
    },

  ];

  return (

    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-xl rounded-full shadow-2xl w-[95%] max-w-md h-16 flex justify-around items-center z-50">

      {navItems.map((item) => {

        const Icon = item.icon;

        return (

          <NavLink
            key={item.name}
            to={item.path}
            className="relative flex min-w-16 flex-col items-center px-3 py-2"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="seller-bottom-nav-pill"
                    className="absolute inset-0 rounded-2xl bg-emerald-50"
                    transition={{ type: "spring", stiffness: 520, damping: 32 }}
                  />
                )}
                <Icon
                  size={22}
                  className={`relative z-10 ${isActive ? "text-emerald-600" : "text-gray-500"}`}
                />
                <span
                  className={`relative z-10 mt-1 text-xs ${isActive ? "text-emerald-600" : "text-gray-500"}`}
                >
                  {item.name}
                </span>
              </>
            )}

          </NavLink>

        );

      })}

    </div>

  );

};

export default BottomNavbar;