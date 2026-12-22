import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowDownWideNarrow,
  Filter,
  MapPin,
  Search,
  Store,
} from "lucide-react";
import { categories } from "../../components/CategorySection/categorydata";
import { getMenuItems } from "../../api/menuApi";
import { useAuth } from "../../context/AuthContext";
import { formatShopDistance } from "../../utils/formatDistance";
import { useShops } from "../../context/ShopContext";
import { SHOP_CATEGORIES } from "../../constants/shopCategories";
import ProductCard from "../../components/ProductSection/ProductCard";
import BottomNavbar from "../../components/BottomNavbar/BottomNavbar";
import RestaurantCard from "../../components/ShopSection/RestaurantCard";
import { getRestaurantCuisineLabels } from "../../components/ShopSection/restaurantUtils";

const CategoryShops = () => {
  const { type } = useParams();
  const navigate = useNavigate();
  const { location, city } = useAuth();
  const { fetchNearbyShops, shops, loading, error: shopsError } = useShops();
  const [shopProducts, setShopProducts] = useState({});
  const [productsLoadedKey, setProductsLoadedKey] = useState("");
  const [productsErrorKey, setProductsErrorKey] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("recommended");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [productReloadKey, setProductReloadKey] = useState(0);
  const [restaurantsOpenOnly, setRestaurantsOpenOnly] = useState(false);
  const [showRestaurantFilters, setShowRestaurantFilters] = useState(false);

  const selectedKey = (type || "groceries").toLowerCase();
  const selectedCategory = categories.find((category) => category.key === selectedKey) || categories[0];
  const categoryMeta = SHOP_CATEGORIES[selectedKey] || SHOP_CATEGORIES.groceries;

  useEffect(() => {
    if (location?.latitude == null || location?.longitude == null) return;

    fetchNearbyShops({
      latitude: location.latitude,
      longitude: location.longitude,
      radius: 20000,
      search: "",
      shopType: selectedKey,
    });
  }, [location?.latitude, location?.longitude, selectedKey, fetchNearbyShops]);

  const filteredShops = useMemo(
    () => shops.filter((shop) => String(shop.shopType || "").toLowerCase() === selectedKey),
    [selectedKey, shops],
  );

  const shopsToRender = useMemo(() => filteredShops.slice(0, 4), [filteredShops]);
  const productSourceShops = useMemo(
    () => selectedKey === "restaurants" ? filteredShops : filteredShops.slice(0, 12),
    [filteredShops, selectedKey],
  );
  const productSourceKey = `${productSourceShops.map((shop) => shop._id).join(",")}:${productReloadKey}`;
  const productsLoading = productSourceShops.length > 0 && productsLoadedKey !== productSourceKey;
  const productsError = productsErrorKey === productSourceKey;

  useEffect(() => {
    if (!productSourceShops.length) return undefined;

    let active = true;

    const loadProducts = async () => {
      const nextProducts = {};
      let failedRequests = 0;

      await Promise.all(
        productSourceShops.map(async (shop) => {
          try {
            const response = await getMenuItems(shop._id);
            const items = Array.isArray(response)
              ? response
              : Array.isArray(response?.menuItems)
                ? response.menuItems
                : Array.isArray(response?.items)
                  ? response.items
                  : Array.isArray(response?.data)
                    ? response.data
                    : [];

            nextProducts[shop._id] = items.map((item) => ({
              ...item,
              shopId: item.shopId || shop._id,
            }));
          } catch (error) {
            console.error("Error fetching shop products:", error);
            failedRequests += 1;
            nextProducts[shop._id] = [];
          }
        })
      );

      if (active) {
        setShopProducts(nextProducts);
        setProductsLoadedKey(productSourceKey);
        setProductsErrorKey(failedRequests === productSourceShops.length ? productSourceKey : "");
      }
    };

    loadProducts();

    return () => {
      active = false;
    };
  }, [productSourceKey, productSourceShops]);

  const listingTitle = selectedKey === "groceries" ? "Fresh Produce" : selectedCategory.title;
  const listingSubtitle =
    selectedKey === "groceries"
      ? "Fresh groceries from local stores near you"
      : `Explore ${selectedCategory.title.toLowerCase()} available near you`;

  const handleShopClick = (shop) => {
    if (!shop?._id) return;
    navigate(`/shop/${shop._id}`);
  };

  const groceryTabs = ["Fruits", "Vegetables", "Herbs", "Organic"];
  const categoryTabs = selectedKey === "groceries" ? groceryTabs : categoryMeta.categories;
  const activeFilter = categoryTabs.includes(selectedFilter) || selectedFilter === "All"
    ? selectedFilter
    : "All";

  const allCategoryProducts = productSourceShops.length
    ? Object.values(shopProducts)
    .flat()
    .filter((product) => product && (product.name || product._id))
    : [];

  const filteredCategoryProducts = allCategoryProducts.filter((product) => {
    const searchableProductText = [
      product.name,
      product.category,
      product.type,
      product.subCategory,
      product.subcategory,
      product.description,
      product.tags,
    ]
      .flatMap((value) => (Array.isArray(value) ? value : [value]))
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch = !searchTerm.trim() || searchableProductText.includes(searchTerm.trim().toLowerCase());
    const matchesAvailability = !inStockOnly || product.isAvailable !== false;

    if (!matchesSearch || !matchesAvailability) return false;

    if (!activeFilter || activeFilter === "All") return true;

    const productCategory = String(
      product.category || product.type || product.subCategory || product.subcategory || ""
    ).toLowerCase();

    const selectedCategoryValue = activeFilter.toLowerCase();

    if (selectedKey === "groceries" && activeFilter === "Organic") {
      return (
        product.isOrganic === true ||
        product.organic === true ||
        searchableProductText.includes("organic")
      );
    }

    return (
      productCategory.includes(selectedCategoryValue) ||
      String(product.name || "").toLowerCase().includes(selectedCategoryValue)
    );
  });

  const visibleCategoryProducts = [...filteredCategoryProducts].sort((a, b) => {
    if (sortBy === "price-low") return Number(a.price || 0) - Number(b.price || 0);
    if (sortBy === "price-high") return Number(b.price || 0) - Number(a.price || 0);
    if (sortBy === "name") return String(a.name || "").localeCompare(String(b.name || ""));
    return 0;
  });

  const restaurantResults = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const results = filteredShops.filter((shop) => {
      const menuItems = shopProducts[shop._id] || [];
      const cuisineLabels = getRestaurantCuisineLabels(shop, menuItems);
      const menuSearchText = menuItems
        .flatMap((item) => [item.name, item.category, item.description])
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const shopSearchText = [
        shop.name,
        shop.description,
        shop.cuisine,
        shop.cuisines,
        cuisineLabels,
      ]
        .flatMap((value) => (Array.isArray(value) ? value : [value]))
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !query || shopSearchText.includes(query) || menuSearchText.includes(query);
      const matchesCuisine =
        activeFilter === "All" ||
        cuisineLabels.some((label) => label.toLowerCase().includes(activeFilter.toLowerCase())) ||
        menuItems.some((item) =>
          [item.name, item.category, item.type]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(activeFilter.toLowerCase())),
        );
      const matchesOpen = !restaurantsOpenOnly || shop.isOpen === true;

      return matchesSearch && matchesCuisine && matchesOpen;
    });

    return results.sort((first, second) => {
      if (sortBy === "distance") {
        return Number(first.distanceKm ?? Infinity) - Number(second.distanceKm ?? Infinity);
      }
      if (sortBy === "rating") {
        return Number(second.rating ?? second.averageRating ?? -Infinity) -
          Number(first.rating ?? first.averageRating ?? -Infinity);
      }
      if (sortBy === "delivery-time") {
        return Number(first.deliveryTimeMinutes ?? Infinity) -
          Number(second.deliveryTimeMinutes ?? Infinity);
      }
      return 0;
    });
  }, [
    activeFilter,
    filteredShops,
    restaurantsOpenOnly,
    searchTerm,
    shopProducts,
    sortBy,
  ]);

  if (selectedKey === "restaurants") {
    return (
      <div className="customer-listing-safe-bottom min-h-screen w-full overflow-x-hidden bg-[#FFF9ED] px-4 py-4 text-[#26352A] sm:px-6 sm:py-6">
        <main className="mx-auto w-full max-w-[1200px]">
          <header className="mb-5 rounded-[20px] border border-[#EAE4D8] bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#F1E9D9] text-[#173B25] transition hover:bg-[#EAE4D8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173B25]"
                aria-label="Go back"
              >
                <ArrowLeft size={19} />
              </button>
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-xl font-black sm:text-2xl">Restaurants</h1>
                <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[#778276] sm:text-sm">
                  <MapPin size={13} className="shrink-0" />
                  <span className="truncate">{city || location?.formattedAddress || "Delivery location unavailable"}</span>
                </p>
              </div>
            </div>
            <label className="mt-4 flex h-12 items-center gap-3 rounded-[14px] border border-[#EAE4D8] bg-[#FFF9ED] px-4 transition focus-within:ring-4 focus-within:ring-[#173B25]/10">
              <Search size={18} className="shrink-0 text-[#778276]" />
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search restaurants and dishes"
                aria-label="Search restaurants and dishes"
                className="w-full bg-transparent text-sm outline-none placeholder:text-[#778276]"
              />
            </label>
          </header>

          <section aria-label="Cuisine categories" className="mb-5">
            <h2 className="mb-3 text-base font-black">Explore cuisines</h2>
            <div className="flex gap-2 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {["All", ...categoryMeta.categories].map((cuisine) => (
                <button
                  key={cuisine}
                  type="button"
                  onClick={() => setSelectedFilter(cuisine)}
                  aria-pressed={activeFilter === cuisine}
                  className={`min-h-10 shrink-0 rounded-full px-4 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173B25] ${
                    activeFilter === cuisine
                      ? "bg-[#173B25] text-white shadow-sm"
                      : "border border-[#EAE4D8] bg-white text-[#778276] hover:border-[#173B25]/30 hover:text-[#173B25]"
                  }`}
                >
                  {cuisine}
                </button>
              ))}
            </div>
          </section>

          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-black">
              {activeFilter === "All" ? "Restaurants near you" : activeFilter}
            </h2>
            <div className="flex shrink-0 items-center gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowRestaurantFilters((visible) => !visible)}
                  aria-expanded={showRestaurantFilters}
                  aria-label="Restaurant filters"
                  className={`grid h-10 w-10 place-items-center rounded-xl border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173B25] ${
                    restaurantsOpenOnly
                      ? "border-[#173B25] bg-[#173B25] text-white"
                      : "border-[#EAE4D8] bg-white text-[#26352A]"
                  }`}
                >
                  <Filter size={16} />
                </button>
                {showRestaurantFilters && (
                  <div className="absolute right-0 top-12 z-20 w-48 rounded-xl border border-[#EAE4D8] bg-white p-3 shadow-lg">
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-[#26352A]">
                      <input
                        type="checkbox"
                        checked={restaurantsOpenOnly}
                        onChange={(event) => setRestaurantsOpenOnly(event.target.checked)}
                        className="accent-[#173B25]"
                      />
                      Open restaurants
                    </label>
                  </div>
                )}
              </div>
              <label className="flex h-10 items-center gap-1.5 rounded-xl border border-[#EAE4D8] bg-white px-2.5 text-xs text-[#26352A]">
                <ArrowDownWideNarrow size={14} className="text-[#173B25]" />
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  aria-label="Sort restaurants"
                  className="max-w-[116px] bg-transparent outline-none"
                >
                  <option value="recommended">Recommended</option>
                  <option value="distance">Distance</option>
                  <option value="rating">Rating</option>
                  <option value="delivery-time">Delivery time</option>
                </select>
              </label>
            </div>
          </div>

          {shopsError ? (
            <div className="rounded-[20px] border border-[#EAE4D8] bg-white px-5 py-10 text-center">
              <Store size={30} className="mx-auto text-[#778276]" />
              <h2 className="mt-3 font-bold">Restaurants couldn’t be loaded</h2>
              <p className="mt-1 text-sm text-[#778276]">
                {location?.latitude == null || location?.longitude == null
                  ? "Set a delivery location before trying again."
                  : "Check your connection and try again."}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (location?.latitude != null && location?.longitude != null) {
                    fetchNearbyShops({
                      latitude: location.latitude,
                      longitude: location.longitude,
                      radius: 20000,
                      search: "",
                      shopType: selectedKey,
                    });
                  }
                }}
                disabled={location?.latitude == null || location?.longitude == null}
                className="mt-4 min-h-11 rounded-xl bg-[#173B25] px-5 text-sm font-bold text-white transition hover:bg-[#245536] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Try again
              </button>
            </div>
          ) : loading || productsLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="overflow-hidden rounded-[20px] border border-[#EAE4D8] bg-white p-2.5">
                  <div className="aspect-[16/9] animate-pulse rounded-[15px] bg-[#F1E9D9]" />
                  <div className="space-y-2 p-2">
                    <div className="h-4 w-2/3 animate-pulse rounded bg-[#F1E9D9]" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-[#F1E9D9]" />
                    <div className="h-3 w-3/4 animate-pulse rounded bg-[#F1E9D9]" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredShops.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-[#D8DCCF] bg-white px-5 py-12 text-center">
              <Store size={30} className="mx-auto text-[#778276]" />
              <h2 className="mt-3 font-bold">No restaurants nearby yet</h2>
              <p className="mt-1 text-sm text-[#778276]">
                Try again later or choose a different delivery location.
              </p>
            </div>
          ) : restaurantResults.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-[#D8DCCF] bg-white px-5 py-12 text-center">
              <Search size={26} className="mx-auto text-[#778276]" />
              <h2 className="mt-3 font-bold">No matching restaurants</h2>
              <p className="mt-1 text-sm text-[#778276]">Try another dish, cuisine, or filter.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setSelectedFilter("All");
                  setRestaurantsOpenOnly(false);
                }}
                className="mt-4 min-h-11 rounded-xl border border-[#EAE4D8] px-5 text-sm font-bold text-[#173B25]"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <>
              {productsError && (
                <p className="mb-3 rounded-xl bg-[#F1E9D9] px-3 py-2 text-xs text-[#778276]" role="status">
                  Dish details are temporarily unavailable. Restaurant search is still available.
                </p>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {restaurantResults.map((shop) => (
                  <RestaurantCard
                    key={shop._id}
                    shop={shop}
                    menuItems={shopProducts[shop._id] || []}
                  />
                ))}
              </div>
            </>
          )}
        </main>
        <BottomNavbar />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#FFF9ED] px-4 py-4 text-[#26352A] sm:px-6 sm:py-6">
      <main className="mx-auto w-full max-w-[1200px]">
        <header className="mb-5 rounded-[22px] border border-[#EAE4D8] bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#F1E9D9] text-[#173B25] transition hover:bg-[#EAE4D8]"
              aria-label="Go back"
            >
              <ArrowLeft size={19} />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-xl font-black sm:text-2xl">{listingTitle}</h1>
              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[#778276] sm:text-sm">
                <MapPin size={13} />
                {city || (location ? "Nearby" : "Choose your location")} · {listingSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => document.getElementById("category-search")?.focus()}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#EAE4D8] text-[#173B25] sm:hidden"
              aria-label="Search products"
            >
              <Search size={18} />
            </button>
            <div className="hidden items-center gap-1 rounded-full bg-[#F1E9D9] px-3 py-2 text-xs text-[#778276] sm:flex">
              <MapPin size={14} className="text-[#173B25]" />
              <span>{city || "Your location"}</span>
            </div>
          </div>

          <label className="mt-4 flex h-12 items-center gap-3 rounded-[14px] border border-[#EAE4D8] bg-[#FFF9ED] px-4 focus-within:ring-4 focus-within:ring-[#173B25]/10">
            <Search size={18} className="shrink-0 text-[#778276]" />
            <input
              id="category-search"
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder={`Search ${selectedCategory.title.toLowerCase()}...`}
              className="w-full bg-transparent text-sm outline-none placeholder:text-[#778276]"
            />
          </label>
        </header>

        <section className="mb-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-black">{selectedKey === "groceries" ? "Shop by category" : `${selectedCategory.title} categories`}</h2>
              <p className="mt-0.5 text-xs text-[#778276]">Choose a category to narrow your search</p>
            </div>
            <span className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-[#778276] ring-1 ring-[#EAE4D8]">
              {filteredCategoryProducts.length} items
            </span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {["All", ...categoryTabs].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedFilter(tag)}
                className={`min-h-10 shrink-0 rounded-full px-4 text-xs font-bold transition ${
                  activeFilter === tag
                    ? "bg-[#173B25] text-white shadow-sm"
                    : "border border-[#EAE4D8] bg-white text-[#778276] hover:border-[#173B25]/30 hover:text-[#173B25]"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </section>

        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black">{activeFilter === "All" ? listingTitle : activeFilter}</h2>
            <p className="text-xs text-[#778276]">
              {visibleCategoryProducts.length} products {selectedKey === "groceries" ? "from local stores" : "available nearby"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setInStockOnly((current) => !current)}
              aria-pressed={inStockOnly}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                inStockOnly
                  ? "border-[#173B25] bg-[#173B25] text-white"
                  : "border-[#EAE4D8] bg-white text-[#26352A]"
              }`}
            >
              <Filter size={14} />
              <span className="hidden sm:inline">In stock</span>
            </button>
            <label className="flex h-10 items-center gap-1.5 rounded-xl border border-[#EAE4D8] bg-white px-2.5 text-xs text-[#26352A]">
              <ArrowDownWideNarrow size={14} className="text-[#173B25]" />
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                aria-label="Sort products"
                className="max-w-[100px] bg-transparent outline-none"
              >
                <option value="recommended">Sort</option>
                <option value="price-low">Price: Low to high</option>
                <option value="price-high">Price: High to low</option>
                <option value="name">Name</option>
              </select>
            </label>
          </div>
        </div>

        {loading || productsLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="overflow-hidden rounded-[22px] border border-[#EAE4D8] bg-white p-2">
                <div className="aspect-square animate-pulse rounded-[17px] bg-[#F1E9D9]" />
                <div className="space-y-2 p-2">
                  <div className="h-3 w-2/3 animate-pulse rounded bg-[#F1E9D9]" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-[#F1E9D9]" />
                  <div className="h-8 animate-pulse rounded-xl bg-[#F1E9D9]" />
                </div>
              </div>
            ))}
          </div>
        ) : productsError ? (
          <div className="rounded-[22px] border border-[#EAE4D8] bg-white px-5 py-10 text-center">
            <p className="font-bold">Products couldn’t be loaded</p>
            <p className="mt-1 text-sm text-[#778276]">Please try again in a moment.</p>
            <button
              type="button"
              onClick={() => setProductReloadKey((key) => key + 1)}
              className="mt-4 rounded-full bg-[#173B25] px-5 py-2.5 text-sm font-bold text-white"
            >
              Retry
            </button>
          </div>
        ) : visibleCategoryProducts.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-[#D8DCCF] bg-white px-5 py-12 text-center">
            <Store size={30} className="mx-auto text-[#778276]" />
            <p className="mt-3 font-bold">No products found</p>
            <p className="mt-1 text-sm text-[#778276]">
              {filteredShops.length === 0
                ? `No ${selectedCategory.title.toLowerCase()} stores found nearby.`
                : "Try another search or category."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {visibleCategoryProducts.map((product, index) => (
              <ProductCard
                key={`${product._id || product.id || index}-${index}`}
                product={product}
                shopId={product.shopId || product.shop?._id}
              />
            ))}
          </div>
        )}

        {shopsToRender.length > 0 && (
          <section className="mt-8 pb-[6rem] sm:pb-[4rem]">
            <div className="mb-3">
              <h2 className="text-lg font-black">Nearby {selectedCategory.title} stores</h2>
              <p className="text-xs text-[#778276]">Shop more from stores around you</p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {shopsToRender.map((shop) => (
                <button
                  key={shop._id}
                  type="button"
                  onClick={() => handleShopClick(shop)}
                  className="overflow-hidden rounded-[18px] border border-[#EAE4D8] bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="h-24 bg-[#F1E9D9]">
                    {shop.image && <img src={shop.image} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="p-3">
                    <p className="truncate text-sm font-bold">{shop.name}</p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-[#778276]">
                      <MapPin size={11} /> {formatShopDistance(shop)} km away
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
      <BottomNavbar />
    </div>
  );
};

export default CategoryShops;
