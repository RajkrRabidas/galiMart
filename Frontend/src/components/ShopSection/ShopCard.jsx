import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Bike, Star } from "lucide-react";
import { formatShopDistance } from "../../utils/formatDistance";

const ShopCard = ({ shop }) => {
  const navigate = useNavigate();

  return (
    <motion.article
      layoutId={`shop-card-${shop._id}`}
      onClick={() => navigate(`/shop/${shop._id}`)}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", stiffness: 340, damping: 22 }}
      className="w-full min-w-0 cursor-pointer overflow-hidden rounded-xl border border-slate-200 bg-white transition duration-200 hover:border-blue-200 hover:shadow-md"
    >
      <div className="relative h-28 overflow-hidden bg-slate-100 sm:h-36 lg:h-40">
        <motion.img
          whileHover={{ scale: 1.08 }}
          transition={{ duration: 0.45 }}
          src={shop.image}
          alt={shop.name}
          className={`h-full w-full object-cover ${shop?.isOpen ? "" : "grayscale-100"}`}
        />

          {
            !shop.isOpen && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                <span className="rounded-2xl bg-black/80 px-3 py-1 text-sm font-semibold text-white">
                  Closed
                </span>
              </div>
            )
          }

        <span className="absolute left-2 top-2 rounded-md bg-white/95 px-2 py-1 text-[9px] font-semibold text-slate-800 shadow-sm sm:left-3 sm:top-3 sm:text-[11px]">
          {formatShopDistance(shop)} km away
        </span>
      </div>

      <div className="p-3 sm:p-4">
        <h3 className="truncate text-sm font-bold text-slate-900 sm:text-lg">{shop.name}</h3>
        <p className="mt-1 truncate text-[11px] text-slate-500 sm:mt-2 sm:line-clamp-2 sm:text-sm">{shop.autoLocation?.formattedAddress || "Grocery store"}</p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px] sm:mt-4 sm:gap-3 sm:text-sm">
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-amber-800 sm:px-2.5">
            <Star size={13} className="fill-amber-400 text-amber-400" />
            {shop.rating || "4.8"}
          </span>
          <span className="inline-flex items-center gap-1 rounded-2xl bg-slate-100 px-2 py-1 text-slate-600 sm:px-3">
            <Bike size={13} />
            Free delivery
          </span>
        </div>
      </div>
    </motion.article>
  );
};
export default ShopCard;
