import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Clock3, Package, RotateCw, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { getNearbyBestsellers } from "../../api/menuApi";
import { useAuth } from "../../context/AuthContext";
import { getRecentlyViewed } from "../../utils/recentlyViewed";
import StoreProductCard from "../ShopSection/StoreProductCard";

const getId = (value) => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  const id = value?._id || value?.id;
  return id == null ? "" : String(id);
};

const HomeDiscoverySections = ({ shops = [] }) => {
  const { user } = useAuth();
  const userId = getId(user) || "guest";
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [bestsellerResult, setBestsellerResult] = useState({
    shopIdsKey: "",
    products: [],
    error: false,
  });
  const [retryCount, setRetryCount] = useState(0);

  const shopIds = useMemo(
    () =>
      shops
        .filter((shop) => shop?._id && shop.isOpen !== false)
        .slice(0, 10)
        .map((shop) => String(shop._id)),
    [shops],
  );
  const shopIdsKey = shopIds.join(",");

  useEffect(() => {
    const refreshRecentlyViewed = () => setRecentlyViewed(getRecentlyViewed(userId));
    const handleStorage = (event) => {
      if (event.key === null || event.key === `galiMartRecentlyViewed:${userId}`) {
        refreshRecentlyViewed();
      }
    };

    refreshRecentlyViewed();
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [userId]);

  useEffect(() => {
    let active = true;
    if (!shopIdsKey) return () => {
      active = false;
    };

    getNearbyBestsellers(shopIdsKey.split(","))
      .then((products) => {
        if (active) {
          setBestsellerResult({
            shopIdsKey,
            products: Array.isArray(products) ? products : [],
            error: false,
          });
        }
      })
      .catch((error) => {
        console.error(
          "Unable to load nearby bestsellers:",
          error?.response?.data || error?.message || error,
        );
        if (active) {
          setBestsellerResult({ shopIdsKey, products: [], error: true });
        }
      });

    return () => {
      active = false;
    };
  }, [shopIdsKey, retryCount]);

  const currentBestsellerResult =
    bestsellerResult.shopIdsKey === shopIdsKey ? bestsellerResult : null;
  const loadingBestsellers = Boolean(shopIdsKey) && !currentBestsellerResult;
  const bestsellerError = currentBestsellerResult?.error || false;
  const bestsellers = currentBestsellerResult?.products || [];

  const renderBestsellerGrid = () => (
    <div
      role="list"
      aria-label="Bestselling products"
      className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5"
    >
      {bestsellers.map((product) => {
        const productId = getId(product);
        const shopId = getId(product.shopId);
        if (!productId || !shopId) return null;

        return (
          <motion.div
            key={`${shopId}-${productId}`}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            role="listitem"
            className="min-w-0"
          >
            <StoreProductCard
              product={product}
              shopId={shopId}
              compact
            />
          </motion.div>
        );
      })}
    </div>
  );

  return (
    <>
      <section
        aria-labelledby="bestsellers-heading"
        className="rounded-[24px] border border-[#EAE4D8] bg-white p-4 shadow-[0_10px_26px_rgba(38,53,42,0.05)] sm:p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#EDF4DF] text-[#173B25]">
              <TrendingUp size={20} />
            </span>
            <div className="min-w-0">
              <h2 id="bestsellers-heading" className="truncate text-lg font-black text-[#173B25] sm:text-xl">
                Bestsellers
              </h2>
              <p className="truncate text-xs text-[#778276]">
                Popular picks from nearby stores
              </p>
            </div>
          </div>
        </div>

        {loadingBestsellers ? (
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5" aria-label="Loading bestsellers">
            {[0, 1, 2, 3, 4].map((item) => (
              <div key={item} className="animate-pulse overflow-hidden rounded-xl border border-[#EAE4D8]">
                <div className="aspect-[4/3] bg-[#F1E9D9]/70" />
                <div className="p-2.5">
                  <div className="h-3.5 w-3/4 rounded bg-[#F1E9D9]" />
                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="h-4 w-12 rounded bg-[#F1E9D9]" />
                    <div className="h-7 w-16 rounded-full bg-[#F1E9D9]" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : bestsellerError ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-600">Bestsellers couldn&rsquo;t be loaded right now.</p>
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-bold text-[#173B25] hover:bg-[#EDF4DF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173B25]"
            >
              <RotateCw size={15} />
              Try again
            </button>
          </div>
        ) : bestsellers.length > 0 ? (
          renderBestsellerGrid()
        ) : (
          <p className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
            Bestselling products will appear here as nearby shoppers place orders.
          </p>
        )}
      </section>

      {recentlyViewed.length > 0 && (
        <section
          aria-labelledby="recently-viewed-heading"
          className="rounded-2xl border border-[#EAE4D8] bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="flex items-center gap-2">
            <Clock3 size={17} className="shrink-0 text-[#173B25]" />
            <h2 id="recently-viewed-heading" className="text-sm font-bold text-[#26352A] sm:text-base">
              Continue viewing products
            </h2>
          </div>
          <div
            role="list"
            aria-label="Continue viewing products"
            className="mt-3 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {recentlyViewed.map((product) => {
              const productId = getId(product);
              const shopId = getId(product.shopId);
              if (!productId || !shopId) return null;

              return (
                <Link
                  key={`${shopId}-${productId}`}
                  to={`/product/${productId}?shopId=${shopId}`}
                  state={{ product, shopId }}
                  aria-label={`Continue viewing ${product.name}`}
                  role="listitem"
                  className="group w-[72px] shrink-0 rounded-xl p-1 transition hover:bg-[#F7F4EC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173B25]"
                >
                  <span className="grid aspect-square place-items-center overflow-hidden rounded-lg border border-[#EAE4D8] bg-[#F7F4EC]">
                    {product.image ? (
                      <img
                        src={product.image}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-contain p-1"
                      />
                    ) : (
                      <Package size={22} className="text-[#778276]" />
                    )}
                  </span>
                  <span className="mt-1.5 block line-clamp-2 text-[10px] font-medium leading-4 text-[#26352A] group-hover:text-[#173B25]">
                    {product.name}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
};

export default HomeDiscoverySections;
