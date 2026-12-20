import { useState } from "react";
import { Heart, Minus, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../../context/CartContext";

const getId = (value) => {
  if (typeof value === "string") return value;
  return value?._id || value?.id || null;
};

const StoreProductCard = ({ product, shopId, cartHasDifferentShop = false }) => {
  const navigate = useNavigate();
  const { addToCart, increaseQuantity, decreaseQuantity, cartItems, loading } = useCart();
  const [isFavorite, setIsFavorite] = useState(false);
  const productId = getId(product);
  const cartItem = cartItems.find(
    (item) =>
      getId(item.itemId) === productId &&
      (getId(item.shopId) || getId(item.itemId?.shopId)) === shopId,
  );
  const quantity = cartItem?.quantity || 0;
  const available = product.isAvailable !== false;
  const unit = product.unit || product.measurementUnit || product.quantityUnit;
  const price = Number(product.price);
  const oldPrice = Number(product.oldPrice);
  const discountPercent =
    Number.isFinite(oldPrice) && oldPrice > price && Number.isFinite(price)
      ? Math.round(((oldPrice - price) / oldPrice) * 100)
      : 0;
  const ratingValue = product.rating ?? product.averageRating;
  const rating = Number(ratingValue);
  const preparationTime =
    product.preparationTimeMinutes ?? product.preparationTime ?? product.deliveryTimeMinutes;

  const openDetails = () => {
    navigate(`/product/${productId}?shopId=${shopId}`, {
      state: { product, shopId },
    });
  };

  const handleAdd = async () => {
    if (!productId || !available || cartHasDifferentShop) return;
    await addToCart({ ...product, _id: productId, shopId });
  };

  return (
    <article className="overflow-hidden rounded-[20px] border border-[#EAE4D8] bg-white shadow-[0_8px_24px_rgba(38,53,42,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_34px_rgba(38,53,42,0.12)]">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F1E9D9]">
        <button
          type="button"
          onClick={openDetails}
          aria-label={`View ${product.name} details`}
          className="block h-full w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#173B25]"
        >
          {product.image ? (
            <img
              src={product.image}
              alt={product.name || "Store product"}
              loading="lazy"
              className={`h-full w-full object-cover transition duration-300 hover:scale-[1.03] ${
                available ? "" : "brightness-75"
              }`}
            />
          ) : (
            <span className="grid h-full place-items-center text-sm text-[#778276]">
              Product image unavailable
            </span>
          )}
        </button>
        {!available && (
          <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#778276]">
            Out of stock
          </span>
        )}
        {discountPercent > 0 && available && (
          <span className="absolute left-3 top-3 rounded-full bg-[#F59E0B] px-2.5 py-1 text-[10px] font-black text-[#26352A]">
            {discountPercent}% OFF
          </span>
        )}
        <button
          type="button"
          onClick={() => setIsFavorite((current) => !current)}
          aria-label={isFavorite ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={isFavorite}
          className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-white/95 text-[#26352A] shadow-sm transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173B25]"
        >
          <Heart
            size={18}
            className={isFavorite ? "fill-[#E85D26] text-[#E85D26]" : ""}
          />
        </button>
      </div>

      <div className="p-3.5 sm:p-4">
        {product.category && (
          <p className="truncate text-[10px] font-bold uppercase tracking-[0.12em] text-[#778276]">
            {product.category}
          </p>
        )}
        <button
          type="button"
          onClick={openDetails}
          className="mt-1 block w-full truncate text-left text-sm font-extrabold text-[#26352A] hover:text-[#173B25] focus:outline-none focus-visible:underline sm:text-base"
        >
          {product.name}
        </button>
        {(Number.isFinite(rating) && rating > 0 || preparationTime != null) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold text-[#778276]">
            {Number.isFinite(rating) && rating > 0 && (
              <span className="inline-flex items-center gap-1">
                <span className="text-[#F59E0B]">★</span>
                {rating.toFixed(1)}
              </span>
            )}
            {preparationTime != null && preparationTime !== "" && (
              <span>{typeof preparationTime === "number" ? `${preparationTime} min` : preparationTime}</span>
            )}
          </div>
        )}
        {product.description && (
          <p className="mt-1 line-clamp-2 min-h-9 text-xs leading-5 text-[#778276]">
            {product.description}
          </p>
        )}

        <div className="mt-3 flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="text-lg font-black text-[#173B25]">
              {Number.isFinite(price) ? `₹${price.toLocaleString("en-IN")}` : "Price unavailable"}
            </p>
            {discountPercent > 0 && (
              <p className="text-[11px] text-[#778276] line-through">
                ₹{oldPrice.toLocaleString("en-IN")}
              </p>
            )}
            {unit && <p className="truncate text-[11px] text-[#778276]">per {unit}</p>}
          </div>

          {quantity > 0 ? (
            <div className="flex shrink-0 items-center gap-2 rounded-full border border-[#D5E2D6] bg-[#F3F7F1] p-1">
              <button
                type="button"
                onClick={() => decreaseQuantity(getId(cartItem.itemId) || productId)}
                disabled={loading}
                aria-label={`Decrease ${product.name} quantity`}
                className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#173B25] shadow-sm transition hover:bg-[#F1E9D9] disabled:opacity-50"
              >
                <Minus size={15} />
              </button>
              <span className="min-w-5 text-center text-sm font-bold text-[#26352A]">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => increaseQuantity(getId(cartItem.itemId) || productId)}
                disabled={loading || !available}
                aria-label={`Increase ${product.name} quantity`}
                className="grid h-9 w-9 place-items-center rounded-full bg-[#173B25] text-white shadow-sm transition hover:bg-[#245536] disabled:opacity-50"
              >
                <Plus size={15} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              disabled={loading || !available || cartHasDifferentShop || !Number.isFinite(price)}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#173B25] px-4 text-xs font-bold text-white transition hover:bg-[#245536] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={15} />
              Add
            </button>
          )}
        </div>
        {cartHasDifferentShop && quantity === 0 && available && (
          <p className="mt-2 text-[10px] leading-4 text-[#778276]">
            Clear your other store’s cart before adding this item.
          </p>
        )}
      </div>
    </article>
  );
};

export default StoreProductCard;
