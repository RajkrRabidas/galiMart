import { useRef, useState } from "react";
import { Heart } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import AddToCartControl from "../Cart/AddToCartControl";
import useWishlist from "../../hooks/useWishlist";

const getId = (value) => {
  if (typeof value === "string") return value;
  return value?._id || value?.id || null;
};

const StoreProductCard = ({
  product,
  shopId,
  cartHasDifferentShop = false,
  compact = false,
}) => {
  const navigate = useNavigate();
  const { addToCart, increaseQuantity, decreaseQuantity, cartItems, loading } = useCart();
  const imageRef = useRef(null);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const productId = getId(product);
  const actualShopId = getId(shopId) || getId(product.shopId) || getId(product.shop);
  const { isFavorite, toggleFavorite } = useWishlist(productId);
  const categoryData = product.categoryData || {};
  const variants = Array.isArray(categoryData.variants) ? categoryData.variants : [];
  const selectedVariant = variants.find((variant) => String(variant.sku) === selectedVariantId) ||
    variants.find((variant) => variant.available !== false && Number(variant.stock) > 0) || null;
  const cartItem = cartItems.find(
    (item) =>
      getId(item.itemId) === productId &&
      (getId(item.shopId) || getId(item.itemId?.shopId)) === actualShopId &&
      String(item.variantId || "") === String(selectedVariant?.sku || ""),
  );
  const quantity = cartItem?.quantity || 0;
  const hasDifferentShopCart = cartItems.some((item) => {
    const cartShopId = getId(item.shopId) || getId(item.itemId?.shopId);
    return Boolean(cartShopId && actualShopId && cartShopId !== actualShopId);
  });
  const available = product.isAvailable !== false &&
    Boolean(actualShopId) &&
    !cartHasDifferentShop &&
    !hasDifferentShopCart &&
    (variants.length
      ? Boolean(selectedVariant && selectedVariant.available !== false && Number(selectedVariant.stock) > 0)
      : !Number.isFinite(Number(product.stock)) || Number(product.stock) > 0);
  const unit = categoryData.weight && categoryData.unit
    ? `${categoryData.weight} ${categoryData.unit}`
    : categoryData.packSize || categoryData.portionSize || categoryData.duration ||
      product.unit || product.measurementUnit || product.quantityUnit;
  const price = Number(selectedVariant?.price ?? product.price);
  const oldPrice = Number(selectedVariant?.mrp ?? categoryData.mrp ?? product.mrp ?? product.oldPrice);
  const discountPercent =
    Number.isFinite(oldPrice) && oldPrice > price && Number.isFinite(price)
      ? Math.round(((oldPrice - price) / oldPrice) * 100)
      : 0;
  const image = product.images?.[0] || product.image;

  const openDetails = () => {
    const query = actualShopId ? `?shopId=${actualShopId}` : "";
    navigate(`/product/${productId}${query}`, {
      state: actualShopId ? { product, shopId: actualShopId } : { product },
    });
  };

  const handleAdd = async () => {
    if (!productId || !available) return false;
    return addToCart({ ...product, _id: productId, shopId: actualShopId }, 1, selectedVariant);
  };

  return (
    <article
      className={`flex h-full min-w-0 flex-col overflow-hidden border border-[#EAE4D8] bg-white transition-shadow ${
        compact
          ? "rounded-xl shadow-[0_3px_10px_rgba(23,59,37,0.05)] hover:shadow-[0_6px_16px_rgba(23,59,37,0.1)]"
          : "rounded-2xl shadow-[0_5px_16px_rgba(23,59,37,0.07)] hover:shadow-[0_10px_24px_rgba(23,59,37,0.12)]"
      }`}
    >
      <div
        className={`relative shrink-0 overflow-hidden bg-[#F7F4EC] ${
          compact ? "aspect-[4/3]" : "aspect-square"
        }`}
      >
        <button
          type="button"
          onClick={openDetails}
          aria-label={`View ${product.name} details`}
          className="block h-full w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#173B25]"
        >
          {image && !imageFailed ? (
            <img
              ref={imageRef}
              src={image}
              alt={product.name || "Store product"}
              loading="lazy"
              onError={() => setImageFailed(true)}
              className={`h-full w-full transition duration-300 hover:scale-[1.03] ${
                compact ? "object-contain p-1" : "object-cover"
              }`}
            />
          ) : (
            <span className="grid h-full place-items-center px-3 text-center text-xs text-[#778276]">
              Product image unavailable
            </span>
          )}
        </button>
        {discountPercent > 0 && (
          <span
            className={`absolute rounded-full bg-[#F59E0B] font-extrabold text-[#173B25] ${
              compact ? "left-1.5 top-1.5 px-1.5 py-0.5 text-[9px]" : "left-2 top-2 px-2 py-1 text-[10px]"
            }`}
          >
            {discountPercent}% OFF
          </span>
        )}
        <button
          type="button"
          onClick={toggleFavorite}
          aria-label={isFavorite ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={isFavorite}
          className={`absolute grid place-items-center rounded-full bg-white/95 text-[#173B25] shadow-sm transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173B25] ${
            compact ? "right-1.5 top-1.5 h-7 w-7" : "right-2 top-2 h-8 w-8"
          }`}
        >
          <Heart size={compact ? 14 : 16} className={isFavorite ? "fill-[#F59E0B] text-[#F59E0B]" : ""} />
        </button>
      </div>

      <div className={`flex flex-1 flex-col ${compact ? "p-2.5" : "p-2.5 sm:p-3"}`}>
        <button
          type="button"
          onClick={openDetails}
          className={`line-clamp-2 w-full text-left font-bold text-[#173B25] hover:text-[#245536] focus:outline-none focus-visible:underline ${
            compact ? "min-h-8 text-[13px] leading-4" : "min-h-10 text-sm leading-5 sm:text-[15px]"
          }`}
        >
          {product.name}
        </button>
        {unit && (
          <p className={`truncate text-[#778276] ${compact ? "mt-0.5 text-[10px]" : "mt-1 min-h-4 text-[11px]"}`}>
            {unit}
          </p>
        )}
        {variants.length > 0 && (
          <label className="mt-1.5 block">
            <span className="sr-only">Choose size and colour for {product.name}</span>
            <select
              value={selectedVariant?.sku || ""}
              onChange={(event) => setSelectedVariantId(event.target.value)}
              className={`w-full rounded-lg border border-[#EAE4D8] bg-white px-2 text-[11px] text-[#26352A] focus:border-[#173B25] focus:outline-none ${
                compact ? "h-7" : "h-8"
              }`}
            >
              {variants.map((variant) => (
                <option
                  key={variant.sku}
                  value={variant.sku}
                  disabled={variant.available === false || Number(variant.stock) < 1}
                >
                  {[variant.size, variant.colour].filter(Boolean).join(" · ") || variant.sku}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className={`mt-auto flex items-center justify-between gap-1.5 ${compact ? "pt-1.5" : "items-end pt-2"}`}>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-1">
              <p className={`font-black leading-5 tabular-nums text-[#173B25] ${compact ? "text-sm" : "text-base"}`}>
                {Number.isFinite(price) ? `₹${price.toLocaleString("en-IN")}` : "Price unavailable"}
              </p>
              {discountPercent > 0 && (
                <p className="text-[10px] text-[#778276] line-through tabular-nums">
                  ₹{oldPrice.toLocaleString("en-IN")}
                </p>
              )}
            </div>
          </div>

          <AddToCartControl
            quantity={quantity}
            productName={product.name}
            thumbnailSrc={image}
            thumbnailRef={imageRef}
            compact
            mini={compact}
            disabled={loading || !available}
            addDisabled={!Number.isFinite(price)}
            onAdd={handleAdd}
            onDecrease={() => decreaseQuantity(getId(cartItem?.itemId) || productId, selectedVariant?.sku)}
            onIncrease={() => increaseQuantity(getId(cartItem?.itemId) || productId, selectedVariant?.sku)}
          />
        </div>
      </div>
    </article>
  );
};

export default StoreProductCard;
