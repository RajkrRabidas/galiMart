import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Share2, Heart, Minus, Plus, Store, Star, ShieldCheck, Clock3 } from "lucide-react";
import ProductImage from "../../components/ProductDetails/ProductImage";
import ProductInfo from "../../components/ProductDetails/ProductInfo";
import ShopInfo from "../../components/ProductDetails/ShopInfo";
import DeliveryInfo from "../../components/ProductDetails/DeliveryInfo";
import RelatedProducts from "../../components/ProductDetails/RelatedProducts";
import BottomNavbar from "../../components/BottomNavbar/BottomNavbar";
import { products } from "../../data/products";
import { getMenuItems } from "../../api/menuApi";
import { getShopById } from "../../api/shopApi";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { saveRecentlyViewed } from "../../utils/recentlyViewed";
import useWishlist from "../../hooks/useWishlist";

const getProductsFromResponse = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.menuItems)) return response.menuItems;
  if (Array.isArray(response?.items)) return response.items;
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { cartItems, addToCart, increaseQuantity, decreaseQuantity, loading: cartLoading } = useCart();
  const { user } = useAuth();
  const routeProduct = location.state?.product;
  const routeProductMatches =
    routeProduct && String(routeProduct._id || routeProduct.id) === String(id);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadedProductKey, setLoadedProductKey] = useState("");
  const [isStoreProduct, setIsStoreProduct] = useState(false);
  const [addingProduct, setAddingProduct] = useState(false);
  const [selectedImage, setSelectedImage] = useState("");
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [relatedProducts, setRelatedProducts] = useState([]);
  const shopId = searchParams.get("shopId") || location.state?.shopId;
  const currentProductId = product?._id || product?.id || id;
  const { isFavorite, toggleFavorite } = useWishlist(currentProductId);

  useEffect(() => {
    let active = true;
    if (routeProductMatches && !shopId) {
      return () => {
        active = false;
      };
    }

    if (shopId) {
      Promise.all([getMenuItems(shopId), getShopById(shopId)])
        .then(([response, shopResponse]) => {
          const foundProduct = [...getProductsFromResponse(response), ...(response?.serviceListings || [])].find(
            (item) => String(item._id || item.id) === String(id),
          );
          const shop = shopResponse?.shop || shopResponse?.data?.shop || null;
          if (active) {
            setProduct(foundProduct ? { ...foundProduct, shopId, shop } : null);
            setIsStoreProduct(Boolean(foundProduct));
            setRelatedProducts(getProductsFromResponse(response).filter((item) => String(item._id || item.id) !== String(id)).slice(0, 4));
            setLoadedProductKey(`${id}:${shopId}`);
          }
        })
        .catch((error) => {
          console.error("Error fetching product details:", error?.response?.data || error?.message || error);
          if (active) {
            setProduct(null);
            setIsStoreProduct(false);
            setLoadedProductKey(`${id}:${shopId}`);
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }

    const timer = setTimeout(() => {
      const foundProduct = products.find((item) => item.id === parseInt(id, 10));
      setProduct(foundProduct);
      setIsStoreProduct(false);
      setLoadedProductKey(`${id}:`);
      setLoading(false);
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, location.state, routeProductMatches, routeProduct, shopId]);

  const displayedProduct = shopId ? product : routeProductMatches ? routeProduct : product;
  const displayedIsStoreProduct = Boolean(shopId) && isStoreProduct;
  const isLoadingCurrentProduct = shopId
    ? loadedProductKey !== `${id}:${shopId}`
    : loading;

  useEffect(() => {
    const viewedProduct = routeProductMatches ? routeProduct : product;
    if (!viewedProduct || (!routeProductMatches && isLoadingCurrentProduct)) return;

    saveRecentlyViewed(
      viewedProduct,
      shopId || viewedProduct.shopId,
      user?._id || user?.id || "guest",
    );
  }, [id, isLoadingCurrentProduct, product, routeProduct, routeProductMatches, shopId, user]);

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: displayedProduct?.name,
        text: `Check out ${displayedProduct?.name} on Gali Mart`,
        url: window.location.href,
      });
    } else {
      // Fallback: copy to clipboard
      navigator.clipboard.writeText(window.location.href);
      alert("Product link copied to clipboard!");
    }
  };

  if (isLoadingCurrentProduct && !routeProductMatches) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          {/* Loading Skeleton */}
          <div className="animate-pulse space-y-4">
            <div className="h-8 w-32 bg-gray-200 rounded"></div>
            <div className="grid md:grid-cols-2 gap-8">
              <div className="bg-gray-200 h-96 rounded-2xl"></div>
              <div className="space-y-4">
                <div className="h-6 w-48 bg-gray-200 rounded"></div>
                <div className="h-10 w-64 bg-gray-200 rounded"></div>
                <div className="h-6 w-32 bg-gray-200 rounded"></div>
                <div className="h-12 w-full bg-gray-200 rounded"></div>
              </div>
            </div>
          </div>
        </div>
        <BottomNavbar />
      </div>
    );
  }

  if (!displayedProduct) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Product Not Found
          </h1>
          <p className="text-gray-600 mb-8">
            The product you're looking for may have been removed or is no longer available.
          </p>
          <button
            onClick={() => navigate(-1)}
            className="px-8 py-3 bg-emerald-600 text-white rounded-full hover:bg-emerald-700 transition font-semibold cursor-pointer"
          >
            Go Back
          </button>
        </div>
        <BottomNavbar />
      </div>
    );
  }

  if (displayedIsStoreProduct) {
    const productId = displayedProduct._id || displayedProduct.id;
    const variants = Array.isArray(displayedProduct.categoryData?.variants)
      ? displayedProduct.categoryData.variants
      : [];
    const selectedVariant = variants.find((variant) => String(variant.sku) === selectedVariantId) ||
      variants.find((variant) => variant.available !== false && Number(variant.stock) > 0) || null;
    const galleryImages = [...new Set([...(displayedProduct.images || []), displayedProduct.image].filter(Boolean))];
    const activeImage = galleryImages.includes(selectedImage) ? selectedImage : galleryImages[0] || "";
    const cartItem = cartItems.find((item) => {
      const itemId = item?.itemId?._id || item?.itemId?.id || item?.itemId;
      const itemShopId = item?.shopId?._id || item?.shopId || item?.itemId?.shopId?._id || item?.itemId?.shopId;
      return String(itemId) === String(productId) && String(itemShopId) === String(shopId) &&
        String(item.variantId || "") === String(selectedVariant?.sku || "");
    });
    const quantity = cartItem?.quantity || 0;
    const available = displayedProduct.isAvailable !== false &&
      (!variants.length || (selectedVariant?.available !== false && Number(selectedVariant?.stock) > 0));
    const displayPrice = Number(selectedVariant?.price ?? displayedProduct.price);
    const displayMrp = Number(selectedVariant?.mrp ?? displayedProduct.categoryData?.mrp ?? displayedProduct.mrp ?? displayedProduct.oldPrice);
    const discount = displayMrp > displayPrice ? Math.round((displayMrp - displayPrice) / displayMrp * 100) : 0;
    const categoryData = displayedProduct.categoryData || {};
    const isService = displayedProduct.shopType === "services";
    const cartHasDifferentShop = cartItems.some((item) => {
      const itemShopId =
        item?.shopId?._id ||
        item?.shopId ||
        item?.itemId?.shopId?._id ||
        item?.itemId?.shopId;
      return String(itemShopId) !== String(shopId);
    });

    return (
      <div className="min-h-screen bg-[#FFF9ED] pb-[calc(6rem+env(safe-area-inset-bottom,0px))] text-[#26352A]">
        <header className="sticky top-0 z-30 border-b border-[#EAE4D8] bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={() => navigate(`/shop/${shopId}`)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-bold text-[#173B25] hover:bg-[#F1E9D9]"
            >
              <ChevronLeft size={20} />
              Back to store
            </button>
            <button
              type="button"
              onClick={() => navigate("/cart")}
              className="rounded-full bg-[#173B25] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#245536]"
            >
              View cart
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
          <div className="grid gap-5 md:grid-cols-2 md:gap-10">
          <section>
          <div className="relative aspect-square overflow-hidden rounded-[24px] bg-[#F1E9D9] shadow-sm">
            {activeImage ? (
              <img src={activeImage} alt={displayedProduct.name} className="h-full w-full object-contain p-6 sm:p-10" />
            ) : (
              <div className="grid h-full place-items-center text-[#778276]">Product image unavailable</div>
            )}
            <button
              type="button"
              onClick={toggleFavorite}
              aria-label={isFavorite ? "Remove from wishlist" : "Add to wishlist"}
              aria-pressed={isFavorite}
              className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white text-[#E85D26] shadow"
            >
              <Heart size={20} className={isFavorite ? "fill-[#E85D26]" : ""} />
            </button>
            {discount > 0 && <span className="absolute left-4 top-4 rounded-full bg-[#9F1239] px-3 py-1.5 text-xs font-black text-white">{discount}% OFF</span>}
            {galleryImages.length > 1 && <>
              <button type="button" onClick={() => setSelectedImage(galleryImages[(galleryImages.indexOf(activeImage) - 1 + galleryImages.length) % galleryImages.length])} aria-label="Previous product image" className="absolute left-4 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-emerald-800/30 bg-white/90 text-emerald-900"><ChevronLeft size={20} /></button>
              <button type="button" onClick={() => setSelectedImage(galleryImages[(galleryImages.indexOf(activeImage) + 1) % galleryImages.length])} aria-label="Next product image" className="absolute right-4 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-emerald-900 text-white"><ChevronRight size={20} /></button>
            </>}
          </div>

          {galleryImages.length > 1 && <div className="mt-3 grid grid-cols-4 gap-3">{galleryImages.slice(0, 8).map((image) => <button key={image} type="button" onClick={() => setSelectedImage(image)} className={`aspect-square overflow-hidden rounded-xl border-2 ${activeImage === image ? "border-emerald-800" : "border-transparent"}`}><img src={image} alt="" className="h-full w-full object-cover" /></button>)}</div>}
          </section>

          <div className="flex flex-col justify-center rounded-[24px] border border-[#EAE4D8] bg-white p-5 shadow-sm sm:p-7">
            <button
              type="button"
              onClick={() => navigate(`/shop/${shopId}`)}
              className="mb-4 inline-flex w-fit items-center gap-2 text-xs font-bold text-[#173B25]"
            >
              <Store size={15} />
              Visit store
            </button>
            {displayedProduct.category && (
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#778276]">
                {displayedProduct.category}
              </p>
            )}
            {categoryData.brand && <p className="mt-2 text-sm font-semibold text-[#778276]">{categoryData.brand}</p>}
            <h1 className="mt-2 text-2xl font-black sm:text-3xl">{displayedProduct.name}</h1>
            {Number(displayedProduct.rating || displayedProduct.averageRating) > 0
              ? <div className="mt-3 flex items-center gap-2 text-sm"><span className="inline-flex items-center gap-1 font-bold"><Star size={15} className="fill-amber-400 text-amber-400" />{Number(displayedProduct.rating || displayedProduct.averageRating).toFixed(1)}</span><span className="text-[#778276]">{displayedProduct.reviewCount || displayedProduct.reviews || 0} reviews</span></div>
              : <p className="mt-3 text-xs text-[#778276]">No customer ratings or reviews yet.</p>}
            {displayedProduct.description && (
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#778276]">
                {displayedProduct.description}
              </p>
            )}
            <p className="mt-6 flex items-baseline gap-2 text-3xl font-black text-[#173B25]">
              {isService && categoryData.pricingType === "quote" ? "Price on request" : `₹${displayPrice.toLocaleString("en-IN")}`}
              {displayMrp > displayPrice && <><span className="text-lg font-medium text-slate-400 line-through">₹{displayMrp.toLocaleString("en-IN")}</span><span className="text-sm font-bold text-emerald-700">{discount}% off</span></>}
              {isService && categoryData.pricingType === "hourly" && <span className="text-sm font-medium text-[#778276]">/ hour</span>}
              {(displayedProduct.unit || displayedProduct.measurementUnit || displayedProduct.quantityUnit) && (
                <span className="ml-2 text-sm font-medium text-[#778276]">
                  per {displayedProduct.unit || displayedProduct.measurementUnit || displayedProduct.quantityUnit}
                </span>
              )}
            </p>
            {variants.length > 0 && <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-bold">Choose size and colour</legend>
              <div className="flex flex-wrap gap-2">{variants.map((variant) => {
                const isAvailable = variant.available !== false && Number(variant.stock) > 0;
                const selected = (selectedVariant?.sku === variant.sku);
                return <button key={variant.sku} type="button" disabled={!isAvailable} onClick={() => { setSelectedVariantId(variant.sku); setSelectedImage(""); }} className={`rounded-xl border px-3 py-2 text-left text-xs ${selected ? "border-emerald-800 bg-emerald-50" : "border-slate-200"} disabled:opacity-40`}><span className="block font-bold">{[variant.size, variant.colour].filter(Boolean).join(" · ")}</span><span>₹{Number(variant.price).toLocaleString("en-IN")} · {isAvailable ? `${variant.stock} available` : "Out of stock"}</span></button>;
              })}</div>
            </fieldset>}
            <p className={`mt-3 text-sm font-semibold ${available ? "text-[#218653]" : "text-[#DC4545]"}`}>
              {isService ? "Contact provider to confirm availability" : available ? (Number.isFinite(Number(selectedVariant?.stock)) && variants.length ? `${selectedVariant.stock} available` : "Available") : "Out of stock"}
            </p>
            {displayedProduct.shop?.autoLocation?.formattedAddress && <p className="mt-2 text-xs text-[#778276]">{displayedProduct.shop.autoLocation.formattedAddress}</p>}
            <div className="mt-4 grid gap-2 text-xs text-[#526254] sm:grid-cols-2">
              {categoryData.weight && <p>Weight: {categoryData.weight} {categoryData.unit}</p>}
              {categoryData.preparationTime && <p className="inline-flex items-center gap-1"><Clock3 size={13} />{categoryData.preparationTime} min preparation</p>}
              {categoryData.material && <p>Fabric: {categoryData.material}</p>}
              {categoryData.brand && displayedProduct.shopType === "electronics" && <p>Brand: {categoryData.brand}</p>}
              {categoryData.warranty && <p>Warranty: {categoryData.warranty}</p>}
              {categoryData.composition && <p>Composition: {categoryData.composition}</p>}
            </div>
            {cartHasDifferentShop && quantity === 0 && (
              <p className="mt-3 text-sm text-[#A44721]">
                Your cart has items from another store. Clear it before adding this product.
              </p>
            )}

            {isService ? (
              displayedProduct.shop?.phone && <a href={`tel:${displayedProduct.shop.phone}`} className="mt-6 inline-flex min-h-12 w-fit items-center rounded-xl bg-[#173B25] px-5 text-sm font-bold text-white hover:bg-[#245536]">Contact provider</a>
            ) : quantity > 0 ? (
              <div className="mt-6 flex w-fit items-center gap-3 rounded-full border border-[#D5E2D6] bg-[#F3F7F1] p-1">
                <button
                  type="button"
                  onClick={() => decreaseQuantity(cartItem.itemId?._id || cartItem.itemId || productId, selectedVariant?.sku)}
                  disabled={cartLoading}
                  aria-label="Decrease quantity"
                  className="grid h-10 w-10 place-items-center rounded-full bg-white text-[#173B25] disabled:opacity-50"
                >
                  <Minus size={17} />
                </button>
                <span className="min-w-6 text-center font-bold">{quantity}</span>
                <button
                  type="button"
                  onClick={() => increaseQuantity(cartItem.itemId?._id || cartItem.itemId || productId, selectedVariant?.sku)}
                  disabled={cartLoading || !available}
                  aria-label="Increase quantity"
                  className="grid h-10 w-10 place-items-center rounded-full bg-[#173B25] text-white disabled:opacity-50"
                >
                  <Plus size={17} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  setAddingProduct(true);
                  try {
                    await addToCart({ ...displayedProduct, _id: productId, shopId }, 1, selectedVariant);
                  } finally {
                    setAddingProduct(false);
                  }
                }}
                disabled={!available || (variants.length > 0 && !selectedVariant) || cartHasDifferentShop || cartLoading || addingProduct}
                className="mt-6 min-h-12 rounded-xl bg-[#173B25] px-5 text-sm font-bold text-white transition hover:bg-[#245536] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {addingProduct
                  ? "Adding…"
                  : !available
                    ? "Out of stock"
                    : variants.length > 0 && !selectedVariant
                      ? "Choose a variant"
                      : cartHasDifferentShop
                      ? "Clear other store cart first"
                      : "Add to cart"}
              </button>
            )}
          </div>
          </div>
          <section className="mt-6 rounded-[24px] border border-[#EAE4D8] bg-white p-5 sm:p-7">
            <h2 className="text-lg font-black">{isService ? "Service information" : "Product information"}</h2>
            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(categoryData).filter(([key, value]) => !["variants", "technicalSpecifications", "isAvailable"].includes(key) && value !== "" && value !== null && typeof value !== "object").map(([key, value]) => <p key={key} className="rounded-xl bg-[#FFF9ED] p-3"><span className="font-semibold capitalize">{key.replace(/([A-Z])/g, " $1")}: </span>{typeof value === "boolean" ? value ? "Yes" : "No" : String(value)}</p>)}
              {categoryData.technicalSpecifications && Object.entries(categoryData.technicalSpecifications).map(([key, value]) => <p key={key} className="rounded-xl bg-[#FFF9ED] p-3"><span className="font-semibold">{key}: </span>{String(value)}</p>)}
              {categoryData.ingredients && <p className="rounded-xl bg-[#FFF9ED] p-3 sm:col-span-2"><span className="font-semibold">Ingredients: </span>{categoryData.ingredients.join(", ")}</p>}
              {categoryData.availableDays && <p className="rounded-xl bg-[#FFF9ED] p-3 sm:col-span-2"><span className="font-semibold">Available days: </span>{categoryData.availableDays.join(", ")}</p>}
              {categoryData.availableTimeSlots && <p className="rounded-xl bg-[#FFF9ED] p-3 sm:col-span-2"><span className="font-semibold">Available time slots: </span>{categoryData.availableTimeSlots.join(", ")}</p>}
              {categoryData.allergens && <p className="rounded-xl bg-[#FFF9ED] p-3"><span className="font-semibold">Allergens: </span>{categoryData.allergens}</p>}
            </div>
            {displayedProduct.shop?.name && <div className="mt-5 flex items-center justify-between border-t border-[#EAE4D8] pt-4"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-full bg-emerald-50 font-black text-emerald-900">{displayedProduct.shop.name.slice(0, 1)}</span><div><p className="font-bold">{displayedProduct.shop.name}</p><p className="inline-flex items-center gap-1 text-xs text-emerald-800"><ShieldCheck size={13} />Verified store</p></div></div><button type="button" onClick={() => navigate(`/shop/${shopId}`)} className="rounded-full border border-emerald-800 px-4 py-2 text-sm font-bold text-emerald-900">Visit store</button></div>}
            {!isService && <p className="mt-4 border-t border-[#EAE4D8] pt-4 text-xs text-[#778276]">Return and replacement eligibility is subject to the store’s policy and applicable consumer law. Check the listing or contact the store before ordering.</p>}
          </section>
          {relatedProducts.length > 0 && <section className="mt-8"><h2 className="mb-4 text-xl font-black">More from this store</h2><div className="grid grid-cols-2 gap-3 md:grid-cols-4">{relatedProducts.map((item) => <button key={item._id} type="button" onClick={() => navigate(`/product/${item._id}?shopId=${shopId}`, { state: { product: item, shopId } })} className="overflow-hidden rounded-2xl border border-[#EAE4D8] bg-white text-left"><img src={item.image} alt={item.name} className="aspect-square w-full object-cover" /><span className="block p-3"><span className="block truncate text-sm font-bold">{item.name}</span><span className="mt-1 block font-black text-emerald-900">₹{Number(item.price).toLocaleString("en-IN")}</span></span></button>)}</div></section>}
        </main>
        <BottomNavbar />
      </div>
    );
  }

  // Calculate discount percentage
  const discountPercent = displayedProduct.oldPrice
    ? Math.round(((displayedProduct.oldPrice - displayedProduct.price) / displayedProduct.oldPrice) * 100)
    : 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50 pb-32 md:pb-0">
      {/* Top Navigation */}
      <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-gray-700 hover:text-gray-900 transition font-semibold cursor-pointer"
          >
            <ChevronLeft size={24} />
            <span className="hidden sm:inline">Back to Shop</span>
            <span className="sm:hidden">Back</span>
          </button>

          <div className="flex items-center gap-4">
            <button
              onClick={handleShare}
              className="p-2 hover:bg-gray-100 rounded-full transition cursor-pointer"
              title="Share product"
            >
              <Share2 size={20} className="text-gray-700" />
            </button>
            <button
              onClick={toggleFavorite}
              className="p-2 hover:bg-gray-100 rounded-full transition cursor-pointer"
              title="Add to favorites"
            >
              <Heart
                size={20}
                className={isFavorite ? "fill-red-500 text-red-500" : "text-gray-700"}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Desktop: 2-Column Layout */}
        <div className="grid md:grid-cols-2 gap-12 mb-16">
          {/* Left: Product Image Gallery */}
          <ProductImage image={displayedProduct.image} productName={displayedProduct.name} productId={id} />

          {/* Right: Product Information */}
          <ProductInfo product={displayedProduct} discountPercent={discountPercent} />
        </div>

        {/* Shop Information Section */}
        <div className="mb-16">
          <ShopInfo shop={displayedProduct.shop} />
        </div>

        {/* Delivery Information Section */}
        <div className="mb-16">
          <DeliveryInfo />
        </div>

        {/* About This Product Section */}
        <div className="mb-16">
          <div className="bg-white rounded-2xl p-8 border border-gray-100">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              About This Product
            </h2>
            <p className="text-gray-600 leading-relaxed text-lg">
              {displayedProduct.description}
            </p>
          </div>
        </div>

        {/* Related Products Section */}
        <RelatedProducts />
      </div>

      {/* Bottom Navigation */}
      <BottomNavbar />
    </div>
  );
};

export default ProductDetails;