import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { ChevronLeft, Share2, Heart, Minus, Plus, Store } from "lucide-react";
import ProductImage from "../../components/ProductDetails/ProductImage";
import ProductInfo from "../../components/ProductDetails/ProductInfo";
import ShopInfo from "../../components/ProductDetails/ShopInfo";
import DeliveryInfo from "../../components/ProductDetails/DeliveryInfo";
import RelatedProducts from "../../components/ProductDetails/RelatedProducts";
import BottomNavbar from "../../components/BottomNavbar/BottomNavbar";
import { products } from "../../data/products";
import { getMenuItems } from "../../api/menuApi";
import { useCart } from "../../context/CartContext";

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
  const routeProduct = location.state?.product;
  const routeProductMatches =
    routeProduct && String(routeProduct._id || routeProduct.id) === String(id);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isStoreProduct, setIsStoreProduct] = useState(false);
  const [addingProduct, setAddingProduct] = useState(false);
  const shopId = searchParams.get("shopId") || location.state?.shopId;

  useEffect(() => {
    let active = true;
    if (routeProductMatches) {
      return () => {
        active = false;
      };
    }

    if (shopId) {
      getMenuItems(shopId)
        .then((response) => {
          const foundProduct = getProductsFromResponse(response).find(
            (item) => String(item._id || item.id) === String(id),
          );
          if (active) {
            setProduct(foundProduct ? { ...foundProduct, shopId } : null);
            setIsStoreProduct(Boolean(foundProduct));
          }
        })
        .catch((error) => {
          console.error("Error fetching product details:", error?.response?.data || error?.message || error);
          if (active) {
            setProduct(null);
            setIsStoreProduct(false);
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
      setLoading(false);
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, location.state, routeProductMatches, shopId]);

  const displayedProduct = routeProductMatches
    ? { ...routeProduct, shopId }
    : product;
  const displayedIsStoreProduct = routeProductMatches || isStoreProduct;
  const isLoadingCurrentProduct =
    loading ||
    (Boolean(shopId) &&
      String(displayedProduct?._id || displayedProduct?.id) !== String(id));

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
    const cartItem = cartItems.find((item) => {
      const itemId = item?.itemId?._id || item?.itemId?.id || item?.itemId;
      const itemShopId = item?.shopId?._id || item?.shopId || item?.itemId?.shopId?._id || item?.itemId?.shopId;
      return String(itemId) === String(productId) && String(itemShopId) === String(shopId);
    });
    const quantity = cartItem?.quantity || 0;
    const available = displayedProduct.isAvailable !== false;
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

        <main className="mx-auto grid max-w-6xl gap-5 px-4 py-5 sm:px-6 sm:py-8 md:grid-cols-2 md:gap-10">
          <div className="relative aspect-square overflow-hidden rounded-[24px] bg-[#F1E9D9]">
            {displayedProduct.image ? (
              <img src={displayedProduct.image} alt={displayedProduct.name} className="h-full w-full object-cover" />
            ) : (
              <div className="grid h-full place-items-center text-[#778276]">Product image unavailable</div>
            )}
            <button
              type="button"
              onClick={() => setIsFavorite((current) => !current)}
              aria-label={isFavorite ? "Remove from wishlist" : "Add to wishlist"}
              aria-pressed={isFavorite}
              className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white text-[#E85D26] shadow"
            >
              <Heart size={20} className={isFavorite ? "fill-[#E85D26]" : ""} />
            </button>
          </div>

          <div className="flex flex-col justify-center rounded-[24px] border border-[#EAE4D8] bg-white p-5 sm:p-7">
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
            <h1 className="mt-2 text-2xl font-black sm:text-3xl">{displayedProduct.name}</h1>
            {displayedProduct.description && (
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#778276]">
                {displayedProduct.description}
              </p>
            )}
            <p className="mt-6 text-3xl font-black text-[#173B25]">
              ₹{Number(displayedProduct.price).toLocaleString("en-IN")}
              {(displayedProduct.unit || displayedProduct.measurementUnit || displayedProduct.quantityUnit) && (
                <span className="ml-2 text-sm font-medium text-[#778276]">
                  per {displayedProduct.unit || displayedProduct.measurementUnit || displayedProduct.quantityUnit}
                </span>
              )}
            </p>
            <p className={`mt-3 text-sm font-semibold ${available ? "text-[#218653]" : "text-[#DC4545]"}`}>
              {available ? "Available" : "Out of stock"}
            </p>
            {cartHasDifferentShop && quantity === 0 && (
              <p className="mt-3 text-sm text-[#A44721]">
                Your cart has items from another store. Clear it before adding this product.
              </p>
            )}

            {quantity > 0 ? (
              <div className="mt-6 flex w-fit items-center gap-3 rounded-full border border-[#D5E2D6] bg-[#F3F7F1] p-1">
                <button
                  type="button"
                  onClick={() => decreaseQuantity(cartItem.itemId?._id || cartItem.itemId || productId)}
                  disabled={cartLoading}
                  aria-label="Decrease quantity"
                  className="grid h-10 w-10 place-items-center rounded-full bg-white text-[#173B25] disabled:opacity-50"
                >
                  <Minus size={17} />
                </button>
                <span className="min-w-6 text-center font-bold">{quantity}</span>
                <button
                  type="button"
                  onClick={() => increaseQuantity(cartItem.itemId?._id || cartItem.itemId || productId)}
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
                  await addToCart({ ...displayedProduct, _id: productId, shopId });
                  setAddingProduct(false);
                }}
                disabled={!available || cartHasDifferentShop || cartLoading || addingProduct}
                className="mt-6 min-h-12 rounded-xl bg-[#173B25] px-5 text-sm font-bold text-white transition hover:bg-[#245536] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {addingProduct
                  ? "Adding…"
                  : !available
                    ? "Out of stock"
                    : cartHasDifferentShop
                      ? "Clear other store cart first"
                      : "Add to cart"}
              </button>
            )}
          </div>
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
              onClick={() => setIsFavorite(!isFavorite)}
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