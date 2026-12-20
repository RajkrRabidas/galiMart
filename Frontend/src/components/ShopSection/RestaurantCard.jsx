import { useState } from "react";
import { Bike, Clock3, Heart, MapPin, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { formatShopDistance } from "../../utils/formatDistance";
import { getRestaurantCuisineLabels } from "./restaurantUtils";

const RestaurantCard = ({ shop, menuItems = [] }) => {
  const [isFavorite, setIsFavorite] = useState(false);
  const cuisines = getRestaurantCuisineLabels(shop, menuItems);
  const rating = Number(shop.rating ?? shop.averageRating);
  const deliveryTime =
    shop.deliveryTime ?? shop.estimatedDeliveryTime ?? shop.deliveryTimeMinutes;
  const deliveryFee = shop.deliveryFee ?? shop.deliveryCharge;
  const rawDistance = shop.distanceKm ?? shop.distance;
  const hasDistance =
    rawDistance != null &&
    rawDistance !== "" &&
    Number.isFinite(Number.parseFloat(String(rawDistance).replace(/,/g, "")));
  const numericDeliveryFee = Number(deliveryFee);
  const deliveryFeeLabel =
    deliveryFee == null
      ? null
      : Number.isFinite(numericDeliveryFee)
        ? numericDeliveryFee === 0
          ? "Free delivery"
          : `₹${numericDeliveryFee} delivery`
        : `${deliveryFee} delivery`;

  return (
    <article className="overflow-hidden rounded-[20px] border border-[#EAE4D8] bg-white shadow-[0_8px_24px_rgba(38,53,42,0.06)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_rgba(38,53,42,0.12)]">
      <div className="relative aspect-[16/9] overflow-hidden bg-[#F1E9D9]">
        <Link
          to={`/shop/${shop._id}`}
          className="block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#173B25]"
          aria-label={`Open ${shop.name}`}
        >
          {shop.image ? (
            <img
              src={shop.image}
              alt={`${shop.name} restaurant`}
              className={`h-full w-full object-cover transition duration-300 hover:scale-[1.03] ${
                shop.isOpen === false ? "brightness-75" : ""
              }`}
            />
          ) : (
            <div className="grid h-full place-items-center text-sm text-[#778276]">
              Restaurant image unavailable
            </div>
          )}
        </Link>

        <span
          className={`absolute bottom-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-bold ${
            shop.isOpen === true
              ? "bg-[#173B25] text-white"
              : shop.isOpen === false
                ? "bg-white/95 text-[#26352A]"
                : "bg-white/95 text-[#778276]"
          }`}
        >
          {shop.isOpen === true ? "Open" : shop.isOpen === false ? "Closed" : "Status unavailable"}
        </span>

        <button
          type="button"
          onClick={() => setIsFavorite((current) => !current)}
          aria-label={isFavorite ? `Remove ${shop.name} from wishlist` : `Add ${shop.name} to wishlist`}
          aria-pressed={isFavorite}
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-[#26352A] shadow-sm transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173B25]"
        >
          <Heart
            size={18}
            className={isFavorite ? "fill-[#E85D26] text-[#E85D26]" : ""}
          />
        </button>
      </div>

      <div className="p-3.5 sm:p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to={`/shop/${shop._id}`}
              className="block truncate text-base font-extrabold text-[#26352A] hover:text-[#173B25] focus:outline-none focus-visible:underline"
            >
              {shop.name}
            </Link>
            <p className="mt-1 truncate text-xs text-[#778276]">
              {cuisines.length ? cuisines.join(" · ") : "Cuisine details unavailable"}
            </p>
          </div>
          {Number.isFinite(rating) && rating > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#F1E9D9] px-2 py-1 text-xs font-bold text-[#26352A]">
              <Star size={13} className="fill-[#F59E0B] text-[#F59E0B]" />
              {rating.toFixed(1)}
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#EAE4D8] pt-3 text-[11px] text-[#778276]">
          {deliveryTime != null && deliveryTime !== "" && (
            <span className="inline-flex items-center gap-1">
              <Clock3 size={13} />
              {typeof deliveryTime === "number" ? `${deliveryTime} min` : deliveryTime}
            </span>
          )}
          {hasDistance && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={13} />
              {formatShopDistance(shop)} km
            </span>
          )}
          {deliveryFeeLabel && (
            <span className="inline-flex items-center gap-1">
              <Bike size={13} />
              {deliveryFeeLabel}
            </span>
          )}
        </div>
      </div>
    </article>
  );
};

export default RestaurantCard;
