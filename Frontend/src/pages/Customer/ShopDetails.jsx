import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownWideNarrow,
  ArrowLeft,
  Bike,
  Clock3,
  Filter,
  Heart,
  MapPin,
  Phone,
  Search,
  Share2,
  Star,
  Store,
  X,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { getMenuItems } from "../../api/menuApi";
import { getShopById } from "../../api/shopApi";
import toast from "react-hot-toast";
import StoreProductCard from "../../components/ShopSection/StoreProductCard";
import ServiceCard from "../../components/ServiceSection/ServiceCard";
import BottomNavbar from "../../components/BottomNavbar/BottomNavbar";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";

const getShopFromResponse = (response) =>
  response?.shop || response?.data?.shop || (response?._id ? response : null);

const getProductsFromResponse = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.menuItems)) return response.menuItems;
  if (Array.isArray(response?.items)) return response.items;
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

const getId = (value) => {
  if (typeof value === "string") return value;
  return value?._id || value?.id || null;
};

const getCartShopId = (item) =>
  getId(item?.shopId) || getId(item?.itemId?.shopId);

const getDistanceInKm = (customerLocation, storeLocation) => {
  const coordinates = storeLocation?.coordinates;
  const latitude = Number(customerLocation?.latitude);
  const longitude = Number(customerLocation?.longitude);

  if (
    !Array.isArray(coordinates) ||
    coordinates.length < 2 ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  const [storeLongitude, storeLatitude] = coordinates.map(Number);
  if (!Number.isFinite(storeLatitude) || !Number.isFinite(storeLongitude)) return null;

  const radians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(storeLatitude - latitude);
  const longitudeDelta = radians(storeLongitude - longitude);
  const distance =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(latitude)) *
      Math.cos(radians(storeLatitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  const angle = 2 * Math.atan2(Math.sqrt(distance), Math.sqrt(1 - distance));

  return Number((6371 * angle).toFixed(1));
};

const getProductCategory = (product) =>
  typeof product.category === "string" && product.category.trim()
    ? product.category.trim()
    : typeof product.type === "string" && product.type.trim()
      ? product.type.trim()
      : "";

const formatStoreDetail = (label, value) => {
  if (typeof value !== "number") return value;
  if (label === "Estimated delivery") return `${value} min`;
  return `₹${value.toLocaleString("en-IN")}`;
};

const getPopularity = (product) => {
  const fields = [
    "popularityScore",
    "popularity",
    "soldCount",
    "salesCount",
    "orderCount",
  ];

  for (const field of fields) {
    const value = Number(product[field]);
    if (product[field] != null && Number.isFinite(value)) return value;
  }

  return null;
};

const StoreSkeleton = () => (
  <>
    <div className="h-[260px] w-full animate-pulse rounded-b-[30px] bg-[#E4E8DE] sm:h-[320px]" />
    <div className="mx-auto max-w-[1200px] animate-pulse px-4 sm:px-6">
      <div className="-mt-7 h-32 rounded-[22px] border border-[#EAE4D8] bg-white" />
      <div className="mt-7 h-12 rounded-2xl bg-[#F1E9D9]" />
      <div className="mt-6 flex gap-3 overflow-hidden">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="h-24 w-20 shrink-0 rounded-2xl bg-[#F1E9D9]" />
        ))}
      </div>
      <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="overflow-hidden rounded-[20px] bg-white p-2 ring-1 ring-[#EAE4D8]">
            <div className="aspect-[4/3] rounded-[15px] bg-[#F1E9D9]" />
            <div className="mt-3 h-4 w-3/4 rounded bg-[#F1E9D9]" />
            <div className="mt-2 h-4 w-1/2 rounded bg-[#F1E9D9]" />
          </div>
        ))}
      </div>
    </div>
  </>
);

const Storefront = ({ id }) => {
  const navigate = useNavigate();
  const { location: customerLocation } = useAuth();
  const { cartItems, subtotal } = useCart();
  const productSectionRef = useRef(null);

  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [serviceListings, setServiceListings] = useState([]);
  const [shopLoading, setShopLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [shopError, setShopError] = useState(null);
  const [productsError, setProductsError] = useState(null);
  const [shopRetryKey, setShopRetryKey] = useState(0);
  const [productsRetryKey, setProductsRetryKey] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sortBy, setSortBy] = useState("recommended");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [activeStoreTab, setActiveStoreTab] = useState("all");
  const [isFavorite, setIsFavorite] = useState(false);

  useEffect(() => {
    let active = true;

    const loadShop = async () => {
      setShopLoading(true);
      setShopError(null);
      setShop(null);
      try {
        const response = await getShopById(id);
        const store = getShopFromResponse(response);
        if (!store) throw new Error("The store response did not contain a store.");
        if (active) setShop(store);
      } catch (error) {
        console.error("Error fetching shop data:", error?.response?.data || error?.message || error);
        if (active) setShopError(error);
      } finally {
        if (active) setShopLoading(false);
      }
    };

    if (id) loadShop();

    return () => {
      active = false;
    };
  }, [id, shopRetryKey]);

  useEffect(() => {
    let active = true;

    const loadProducts = async () => {
      setProductsLoading(true);
      setProductsError(null);
      setProducts([]);
      setServiceListings([]);
      try {
        const response = await getMenuItems(id);
        if (active) {
          setProducts(getProductsFromResponse(response));
          setServiceListings(Array.isArray(response?.serviceListings) ? response.serviceListings : []);
        }
      } catch (error) {
        console.error("Error fetching store products:", error?.response?.data || error?.message || error);
        if (active) setProductsError(error);
      } finally {
        if (active) setProductsLoading(false);
      }
    };

    if (id) loadProducts();

    return () => {
      active = false;
    };
  }, [id, productsRetryKey]);

  const categories = useMemo(() => {
    const grouped = new Map();
    products.forEach((product) => {
      const category = getProductCategory(product);
      if (!category) return;
      const existing = grouped.get(category);
      if (!existing || (!existing.image && product.image)) grouped.set(category, product);
    });

    return [...grouped.entries()].map(([name, product]) => ({
      name,
      image: product.image,
    }));
  }, [products]);

  const hasPopularityData = products.some((product) => getPopularity(product) !== null);
  const searchSuggestions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return [];

    return products
      .filter((product) =>
        [product.name, product.description, getProductCategory(product)]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(query),
      )
      .slice(0, 4);
  }, [products, searchTerm]);

  const filteredProducts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const minimum = minPrice === "" ? null : Number(minPrice);
    const maximum = maxPrice === "" ? null : Number(maxPrice);
    const filtered = products.filter((product) => {
      const category = getProductCategory(product);
      const searchableText = [
        product.name,
        product.description,
        category,
        product.brand,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const price = Number(product.price);
      const isOffer =
        product.isAvailable !== false &&
        Number.isFinite(Number(product.oldPrice)) &&
        Number(product.oldPrice) > price;
      const matchesStoreTab =
        activeStoreTab === "all" ||
        (activeStoreTab === "offers" && isOffer) ||
        (activeStoreTab === "popular" && getPopularity(product) !== null);

      return (
        (!query || searchableText.includes(query)) &&
        (selectedCategory === "All" || category === selectedCategory) &&
        (!availableOnly || product.isAvailable !== false) &&
        (minimum == null || price >= minimum) &&
        (maximum == null || price <= maximum) &&
        matchesStoreTab
      );
    });

    if (sortBy === "price-low") return filtered.sort((a, b) => Number(a.price) - Number(b.price));
    if (sortBy === "price-high") return filtered.sort((a, b) => Number(b.price) - Number(a.price));
    if ((sortBy === "popularity" || activeStoreTab === "popular") && hasPopularityData) {
      return filtered.sort((a, b) => (getPopularity(b) ?? -Infinity) - (getPopularity(a) ?? -Infinity));
    }
    return filtered;
  }, [
    availableOnly,
    activeStoreTab,
    hasPopularityData,
    maxPrice,
    minPrice,
    products,
    searchTerm,
    selectedCategory,
    sortBy,
  ]);

  const cartHasDifferentShop = cartItems.some((item) => getCartShopId(item) !== id);
  const cartCount = cartItems
    .filter((item) => getCartShopId(item) === id)
    .reduce((sum, item) => sum + (item.quantity || 0), 0);
  const cartSubtotal = cartCount > 0 ? subtotal : 0;
  const distanceKm = getDistanceInKm(customerLocation, shop?.autoLocation);
  const activeFilters =
    (selectedCategory !== "All" ? 1 : 0) +
    (minPrice !== "" ? 1 : 0) +
    (maxPrice !== "" ? 1 : 0) +
    (availableOnly ? 1 : 0);

  const clearFilters = () => {
    setSelectedCategory("All");
    setMinPrice("");
    setMaxPrice("");
    setAvailableOnly(false);
    setSearchTerm("");
    setSortBy("recommended");
    setActiveStoreTab("all");
  };

  const scrollToProducts = () => {
    productSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: shop.name, url: window.location.href });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("Store link copied");
      } else {
        toast.error("Sharing isn’t available in this browser");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error("Unable to share store:", error);
        toast.error("Couldn’t share this store");
      }
    }
  };

  if (shopLoading) {
    return (
      <div className="storefront-page min-h-screen bg-[#FFF9ED]">
        <StoreSkeleton />
        <BottomNavbar />
      </div>
    );
  }

  if (shopError || !shop) {
    return (
      <div className="storefront-page flex min-h-screen items-center justify-center bg-[#FFF9ED] px-4">
        <div role="alert" className="w-full max-w-md rounded-[24px] border border-[#EAE4D8] bg-white p-7 text-center shadow-sm">
          <Store size={32} className="mx-auto text-[#778276]" />
          <h1 className="mt-3 text-xl font-black text-[#26352A]">
            {shopError ? "Store couldn’t be loaded" : "Store not found"}
          </h1>
          <p className="mt-2 text-sm text-[#778276]">
            {shopError ? "Check your connection and try again." : "This store may no longer be available."}
          </p>
          {shopError && (
            <button
              type="button"
              onClick={() => setShopRetryKey((key) => key + 1)}
              className="mt-5 min-h-11 rounded-xl bg-[#173B25] px-5 text-sm font-bold text-white transition hover:bg-[#245536]"
            >
              Try again
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mt-3 block min-h-11 w-full rounded-xl border border-[#EAE4D8] text-sm font-bold text-[#173B25]"
          >
            Go back
          </button>
        </div>
        <BottomNavbar />
      </div>
    );
  }

  const supportedDetails = [
    {
      label: "Estimated delivery",
      value: shop.deliveryTime ?? shop.estimatedDeliveryTime ?? shop.deliveryTimeMinutes,
      icon: Clock3,
    },
    {
      label: "Delivery fee",
      value: shop.deliveryFee ?? shop.deliveryCharge,
      icon: Bike,
    },
    {
      label: "Minimum order",
      value: shop.minimumOrderAmount ?? shop.minimumOrder,
      icon: Store,
    },
    {
      label: "Opening hours",
      value: typeof shop.openingHours === "string" ? shop.openingHours : null,
      icon: Clock3,
    },
  ].filter(({ value }) => value != null && value !== "");

  return (
    <div className="storefront-page min-h-screen overflow-x-hidden bg-[#FFF9ED] text-[#26352A]">
      <section className="relative h-[260px] w-full overflow-visible rounded-b-[30px] bg-[#173B25] sm:h-[320px]">
        {shop.image && (
          <img
            src={shop.image}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 rounded-b-[30px] bg-gradient-to-b from-black/50 via-black/10 to-black/65" />
        <div className="relative mx-auto flex h-full max-w-[1200px] flex-col justify-between px-4 pb-9 pt-4 sm:px-6 sm:pt-5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-black/35 text-white backdrop-blur transition hover:bg-black/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ArrowLeft size={19} />
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsFavorite((current) => !current)}
                aria-label={isFavorite ? "Remove store from wishlist" : "Add store to wishlist"}
                aria-pressed={isFavorite}
                className="grid h-11 w-11 place-items-center rounded-full bg-black/35 text-white backdrop-blur transition hover:bg-black/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Heart size={19} className={isFavorite ? "fill-[#E85D26] text-[#E85D26]" : ""} />
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share store"
                className="grid h-11 w-11 place-items-center rounded-full bg-black/35 text-white backdrop-blur transition hover:bg-black/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Share2 size={18} />
              </button>
            </div>
          </div>
          <div className="relative">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setShowSuggestions(false);
                scrollToProducts();
              }}
              className="flex min-h-12 items-center gap-3 rounded-[15px] border border-white/40 bg-white px-4 shadow-xl focus-within:ring-4 focus-within:ring-white/30"
            >
              <Search size={18} className="shrink-0 text-[#778276]" />
              <input
                type="search"
                value={searchTerm}
                onFocus={() => setShowSuggestions(true)}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setShowSuggestions(true);
                }}
                placeholder={`Search ${shop.name} products`}
                aria-label={`Search products in ${shop.name}`}
                className="w-full bg-transparent text-sm text-[#26352A] outline-none placeholder:text-[#778276]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setShowSuggestions(false);
                  }}
                  aria-label="Clear product search"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#778276] hover:bg-[#F1E9D9]"
                >
                  <X size={16} />
                </button>
              )}
              <button
                type="submit"
                className="min-h-9 shrink-0 rounded-xl bg-[#173B25] px-3 text-xs font-bold text-white transition hover:bg-[#245536]"
              >
                Search
              </button>
            </form>
            {showSuggestions && searchTerm.trim() && searchSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-2xl border border-[#EAE4D8] bg-white p-1 shadow-xl">
                {searchSuggestions.map((product) => (
                  <button
                    key={getId(product)}
                    type="button"
                    onClick={() => {
                      setSearchTerm(product.name || "");
                      setShowSuggestions(false);
                      scrollToProducts();
                    }}
                    className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm hover:bg-[#FFF9ED]"
                  >
                    <Search size={14} className="text-[#778276]" />
                    <span className="truncate">{product.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-[1200px] px-4 pb-8 sm:px-6">
        <section className="relative z-10 -mt-7 rounded-[22px] border border-[#EAE4D8] bg-white px-4 pb-4 pt-3 shadow-[0_12px_30px_rgba(38,53,42,0.10)] sm:px-6 sm:pb-5">
          <div className="flex items-start gap-3">
            <div className="h-[68px] w-[68px] shrink-0 overflow-hidden rounded-2xl border-4 border-white bg-[#F1E9D9] shadow-md sm:h-[80px] sm:w-[80px]">
              {shop.image ? (
                <img
                  src={shop.image}
                  alt={`${shop.name} store`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="grid h-full place-items-center text-[#778276]">
                  <Store size={24} />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="max-w-full truncate text-xl font-black sm:text-2xl">
                  {shop.name}
                </h1>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                    shop.isOpen === true
                      ? "bg-[#EAF3E9] text-[#173B25]"
                      : "bg-[#F1E9D9] text-[#778276]"
                  }`}
                >
                  {shop.isOpen === true ? "Open" : "Closed"}
                </span>
              </div>
              <p className="mt-1 flex items-start gap-1.5 text-xs leading-5 text-[#778276] sm:text-sm">
                <MapPin size={14} className="mt-0.5 shrink-0 text-[#173B25]" />
                <span className="line-clamp-2">
                  {shop.autoLocation?.formattedAddress || shop.address || "Address unavailable"}
                </span>
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#778276]">
                {distanceKm != null && <span>{distanceKm} km away</span>}
                {Number.isFinite(Number(shop.rating)) && Number(shop.rating) > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Star size={12} className="fill-[#F59E0B] text-[#F59E0B]" />
                    {Number(shop.rating).toFixed(1)}
                  </span>
                )}
                {Number.isFinite(Number(shop.reviewCount ?? shop.reviews)) &&
                  Number(shop.reviewCount ?? shop.reviews) > 0 && (
                    <span>
                      {Number(shop.reviewCount ?? shop.reviews).toLocaleString("en-IN")} reviews
                    </span>
                  )}
              </div>
            </div>
          </div>
          {supportedDetails.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-[#EAE4D8] pt-3">
              {supportedDetails.map(({ label, value, icon: Icon }) => (
                <span
                  key={label}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#FFF9ED] px-3 text-[11px] font-semibold text-[#778276]"
                >
                  <Icon size={13} className="text-[#173B25]" />
                  {label}: {formatStoreDetail(label, value)}
                </span>
              ))}
            </div>
          )}
        </section>

        <nav
          aria-label="Store product sections"
          className="sticky top-0 z-20 -mx-4 mt-4 border-b border-[#EAE4D8] bg-[#FFF9ED]/95 px-4 backdrop-blur sm:mx-0 sm:rounded-t-2xl sm:border sm:bg-white sm:px-5"
        >
          <div role="tablist" className="flex gap-6 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              { id: "all", label: "All Items" },
              { id: "popular", label: "Popular", disabled: !hasPopularityData },
              { id: "offers", label: "Exclusive Offers" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                onClick={() => {
                  setActiveStoreTab(tab.id);
                  setSelectedCategory("All");
                  scrollToProducts();
                }}
                disabled={tab.disabled}
                aria-selected={activeStoreTab === tab.id}
                className={`relative min-h-12 shrink-0 border-b-[3px] px-1 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173B25] ${
                  activeStoreTab === tab.id
                    ? "border-[#173B25] text-[#173B25]"
                    : "border-transparent text-[#778276] hover:text-[#26352A]"
                } disabled:cursor-not-allowed disabled:opacity-40`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </nav>

        <section ref={productSectionRef} className="scroll-mt-14 pt-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-black sm:text-2xl">
                {activeStoreTab === "all"
                  ? `All Items in ${shop.name}`
                  : activeStoreTab === "popular"
                    ? `Popular from ${shop.name}`
                    : `Exclusive Offers at ${shop.name}`}
              </h2>
              <p className="mt-1 text-sm text-[#778276]">
                {activeStoreTab === "all"
                  ? "Explore everything available from this store."
                  : activeStoreTab === "popular"
                    ? "Products ranked by available popularity data."
                    : "Explore products with an active listed discount."}
              </p>
            </div>
            <p className="text-xs font-semibold text-[#778276]" aria-live="polite">
              {productsLoading
                ? "Loading products…"
                : `${filteredProducts.filter((product) => product.isAvailable !== false).length} available`}
            </p>
          </div>
        </section>

        {categories.length > 0 && (
          <section className="mt-5 rounded-[22px] border border-[#EAE4D8] bg-white px-4 py-4 shadow-sm sm:px-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-black sm:text-lg">Categories</h2>
                <p className="mt-0.5 text-xs text-[#778276]">Browse this store’s products</p>
              </div>
              {selectedCategory !== "All" && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("All");
                    setActiveStoreTab("all");
                  }}
                  className="text-xs font-bold text-[#173B25]"
                >
                  View all
                </button>
              )}
            </div>
            <div className="flex gap-4 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {[{ name: "All", image: shop.image }, ...categories].map((category) => (
                <button
                  key={category.name}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(category.name);
                    setActiveStoreTab("all");
                    scrollToProducts();
                  }}
                  aria-pressed={selectedCategory === category.name}
                  className="flex w-[76px] shrink-0 flex-col items-center gap-2 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173B25]"
                >
                  <span
                    className={`grid h-[68px] w-[68px] place-items-center overflow-hidden rounded-full bg-[#F1E9D9] transition ${
                      selectedCategory === category.name
                        ? "ring-[3px] ring-[#173B25] ring-offset-2"
                        : "ring-1 ring-[#EAE4D8]"
                    }`}
                  >
                    {category.image ? (
                      <img
                        src={category.image}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Store size={22} className="text-[#778276]" />
                    )}
                  </span>
                  <span className="w-full truncate text-[11px] font-bold text-[#26352A]">
                    {category.name}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="mt-6 scroll-mt-14">
          {/* <div className="rounded-[22px] border border-[#EAE4D8] bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFiltersOpen((open) => !open)}
                  aria-expanded={filtersOpen}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173B25] ${
                    filtersOpen || activeFilters
                      ? "border-[#173B25] bg-[#173B25] text-white"
                      : "border-[#EAE4D8] bg-white text-[#26352A]"
                  }`}
                >
                  <Filter size={15} />
                  Filters{activeFilters > 0 ? ` (${activeFilters})` : ""}
                </button>
                <label className="flex min-h-10 items-center gap-1.5 rounded-xl border border-[#EAE4D8] bg-white px-2.5 text-xs text-[#26352A]">
                  <ArrowDownWideNarrow size={14} className="text-[#173B25]" />
                  <select
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value)}
                    aria-label="Sort products"
                    className="max-w-[132px] bg-transparent outline-none"
                  >
                    <option value="recommended">Recommended</option>
                    <option value="popularity" disabled={!hasPopularityData}>
                      {hasPopularityData ? "Popularity" : "Popularity unavailable"}
                    </option>
                    <option value="price-low">Price: Low to high</option>
                    <option value="price-high">Price: High to low</option>
                  </select>
                </label>
              </div>
              <p className="text-xs text-[#778276]" aria-live="polite">
                {filteredProducts.length} {filteredProducts.length === 1 ? "product" : "products"}
              </p>
            </div>

            {filtersOpen && (
              <div className="mt-3 grid gap-3 rounded-2xl bg-[#FFF9ED] p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <label className="text-xs font-semibold text-[#778276]">
                  Minimum price
                  <span className="mt-1 flex h-10 items-center rounded-xl border border-[#EAE4D8] bg-white px-3 text-sm text-[#26352A]">
                    ₹
                    <input
                      type="number"
                      min="0"
                      value={minPrice}
                      onChange={(event) => setMinPrice(event.target.value)}
                      placeholder="Any"
                      aria-label="Minimum price"
                      className="ml-1 w-full bg-transparent outline-none"
                    />
                  </span>
                </label>
                <label className="text-xs font-semibold text-[#778276]">
                  Maximum price
                  <span className="mt-1 flex h-10 items-center rounded-xl border border-[#EAE4D8] bg-white px-3 text-sm text-[#26352A]">
                    ₹
                    <input
                      type="number"
                      min="0"
                      value={maxPrice}
                      onChange={(event) => setMaxPrice(event.target.value)}
                      placeholder="Any"
                      aria-label="Maximum price"
                      className="ml-1 w-full bg-transparent outline-none"
                    />
                  </span>
                </label>
                <label className="flex min-h-10 cursor-pointer items-center gap-2 text-xs font-semibold text-[#26352A]">
                  <input
                    type="checkbox"
                    checked={availableOnly}
                    onChange={(event) => setAvailableOnly(event.target.checked)}
                    className="h-4 w-4 accent-[#173B25]"
                  />
                  Available only
                </label>
              </div>
            )}

            {activeFilters > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {selectedCategory !== "All" && (
                  <span className="rounded-full bg-[#EAF3E9] px-3 py-1 text-[11px] font-semibold text-[#173B25]">
                    {selectedCategory}
                  </span>
                )}
                {minPrice !== "" && (
                  <span className="rounded-full bg-[#EAF3E9] px-3 py-1 text-[11px] font-semibold text-[#173B25]">
                    From ₹{minPrice}
                  </span>
                )}
                {maxPrice !== "" && (
                  <span className="rounded-full bg-[#EAF3E9] px-3 py-1 text-[11px] font-semibold text-[#173B25]">
                    Up to ₹{maxPrice}
                  </span>
                )}
                {availableOnly && (
                  <span className="rounded-full bg-[#EAF3E9] px-3 py-1 text-[11px] font-semibold text-[#173B25]">
                    Available
                  </span>
                )}
                {activeStoreTab !== "all" && (
                  <span className="rounded-full bg-[#FCE9DB] px-3 py-1 text-[11px] font-semibold text-[#A44721]">
                    {activeStoreTab === "offers" ? "Exclusive Offers" : "Popular"}
                  </span>
                )}
                <button
                  type="button"
                  onClick={clearFilters}
                  className="ml-auto min-h-8 px-2 text-xs font-bold text-[#E85D26]"
                >
                  Clear all
                </button>
              </div>
            )}
          </div> */}

          {cartHasDifferentShop && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F3D0B7] bg-[#FFF3E8] px-4 py-3">
              <p className="text-sm text-[#87421F]">
                Your cart has items from another store. Clear it before adding from {shop.name}.
              </p>
              <button
                type="button"
                onClick={() => navigate("/cart")}
                className="min-h-9 rounded-xl border border-[#E85D26]/30 px-3 text-xs font-bold text-[#A44721]"
              >
                View cart
              </button>
            </div>
          )}

          <div className="mt-5">
            {productsLoading ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {Array.from({ length: 8 }).map((_, index) => (
                  <div key={index} className="overflow-hidden rounded-[20px] border border-[#EAE4D8] bg-white p-2">
                    <div className="aspect-[4/3] animate-pulse rounded-[15px] bg-[#F1E9D9]" />
                    <div className="space-y-2 p-2">
                      <div className="h-3 w-2/3 animate-pulse rounded bg-[#F1E9D9]" />
                      <div className="h-4 w-1/2 animate-pulse rounded bg-[#F1E9D9]" />
                      <div className="h-9 w-20 animate-pulse rounded-full bg-[#F1E9D9]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : productsError ? (
              <div role="alert" className="rounded-[22px] border border-[#EAE4D8] bg-white px-5 py-10 text-center">
                <Store size={30} className="mx-auto text-[#778276]" />
                <h2 className="mt-3 font-bold">Products couldn’t be loaded</h2>
                <p className="mt-1 text-sm text-[#778276]">Please check your connection and try again.</p>
                <button
                  type="button"
                  onClick={() => setProductsRetryKey((key) => key + 1)}
                  className="mt-4 min-h-11 rounded-xl bg-[#173B25] px-5 text-sm font-bold text-white transition hover:bg-[#245536]"
                >
                  Try again
                </button>
              </div>
            ) : products.length === 0 ? (
              <div className="rounded-[22px] border border-dashed border-[#D8DCCF] bg-white px-5 py-12 text-center">
                <Store size={30} className="mx-auto text-[#778276]" />
                <h2 className="mt-3 font-bold">No products in this store yet</h2>
                <p className="mt-1 text-sm text-[#778276]">Please check back later.</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="rounded-[22px] border border-dashed border-[#D8DCCF] bg-white px-5 py-12 text-center">
                <Search size={26} className="mx-auto text-[#778276]" />
                <h2 className="mt-3 font-bold">
                  {activeStoreTab === "offers" ? "No exclusive offers right now" : "No matching products"}
                </h2>
                <p className="mt-1 text-sm text-[#778276]">
                  {activeStoreTab === "offers"
                    ? "This store hasn’t listed discounted products."
                    : "Try changing your search or filters."}
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 min-h-11 rounded-xl border border-[#EAE4D8] px-5 text-sm font-bold text-[#173B25]"
                >
                  Clear search and filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {filteredProducts.map((product) => (
                  <StoreProductCard
                    key={getId(product)}
                    product={product}
                    shopId={id}
                    cartHasDifferentShop={cartHasDifferentShop}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {shop.shopType === "services" && (
          <section className="mt-6 space-y-4" aria-labelledby="shop-services-heading">
            <div>
              <h2 id="shop-services-heading" className="text-xl font-black sm:text-2xl">Services from {shop.name}</h2>
              <p className="mt-1 text-sm text-[#778276]">Contact the provider to confirm availability and arrange a booking.</p>
            </div>
            {productsLoading ? (
              <div className="rounded-2xl border border-[#EAE4D8] bg-white p-5 text-sm text-[#778276]">Loading services…</div>
            ) : serviceListings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D8DCCF] bg-white p-8 text-center text-sm text-[#778276]">No published services are available yet.</div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {serviceListings.map((service) => (
                  <ServiceCard
                    key={getId(service)}
                    service={service}
                    onSelect={() => navigate(`/product/${getId(service)}?shopId=${id}`, { state: { product: service, shopId: id } })}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {(shop.description || shop.phone || supportedDetails.length > 0) && (
          <section className="mt-6 rounded-[22px] border border-[#EAE4D8] bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-lg font-black">Store details</h2>
            {shop.description && (
              <p className="mt-2 max-w-3xl whitespace-pre-line text-sm leading-6 text-[#778276]">
                {shop.description}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {(shop.autoLocation?.formattedAddress || shop.address) && (
                <span className="inline-flex items-start gap-2 rounded-xl bg-[#FFF9ED] px-3 py-2 text-xs text-[#778276]">
                  <MapPin size={14} className="mt-0.5 shrink-0 text-[#173B25]" />
                  {shop.autoLocation?.formattedAddress || shop.address}
                </span>
              )}
              {shop.phone != null && shop.phone !== "" && (
                <a
                  href={`tel:${shop.phone}`}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#FFF9ED] px-3 py-2 text-xs font-semibold text-[#173B25] hover:bg-[#F1E9D9]"
                >
                  <Phone size={14} />
                  Call store
                </a>
              )}
              {supportedDetails.map(({ label, value, icon: Icon }) => (
                <span
                  key={label}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#FFF9ED] px-3 py-2 text-xs text-[#778276]"
                >
                  <Icon size={14} className="text-[#173B25]" />
                  {label}: {formatStoreDetail(label, value)}
                </span>
              ))}
            </div>
          </section>
        )}
      </main>

      {cartCount > 0 && (
        <button
          type="button"
          onClick={() => navigate("/cart")}
          data-cart-animation-target=""
          className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] left-1/2 z-40 flex min-h-14 w-[calc(100%-2rem)] max-w-[620px] -translate-x-1/2 items-center justify-between gap-4 rounded-2xl bg-[#173B25] px-4 text-left text-white shadow-[0_14px_36px_rgba(23,59,37,0.28)] transition hover:bg-[#245536] sm:px-5"
          aria-label={`View cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}, subtotal ₹${cartSubtotal}`}
        >
          <span>
            <span className="block text-xs font-semibold text-white/80">
              {cartCount} {cartCount === 1 ? "item" : "items"} in your cart
            </span>
            <span className="mt-0.5 block text-base font-black">
              ₹{cartSubtotal.toLocaleString("en-IN")}
            </span>
          </span>
          <span className="inline-flex items-center gap-2 text-sm font-bold">
            View cart <ArrowLeft size={16} className="rotate-180" />
          </span>
        </button>
      )}
      <BottomNavbar />
    </div>
  );
};

const ShopDetails = () => {
  const { id } = useParams();
  return <Storefront key={id} id={id} />;
};

export default ShopDetails;
