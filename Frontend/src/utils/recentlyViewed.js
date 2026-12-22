const MAX_RECENTLY_VIEWED = 8;

const getId = (value) => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  const id = value?._id || value?.id;
  return id == null ? "" : String(id);
};

export const getRecentlyViewedStorageKey = (userId) =>
  `galiMartRecentlyViewed:${userId || "guest"}`;

export const getRecentlyViewed = (userId) => {
  try {
    const saved = localStorage.getItem(getRecentlyViewedStorageKey(userId));
    if (!saved) return [];

    const products = JSON.parse(saved);
    if (!Array.isArray(products)) return [];

    return products
      .filter((product) => product && getId(product) && getId(product.shopId))
      .slice(0, MAX_RECENTLY_VIEWED);
  } catch (error) {
    console.warn("Unable to read recently viewed products:", error);
    return [];
  }
};

export const saveRecentlyViewed = (product, shopId, userId) => {
  const productId = getId(product);
  const resolvedShopId = getId(shopId || product?.shopId);
  if (!productId || !resolvedShopId || !product?.name) return;

  const recentlyViewedProduct = {
    _id: productId,
    name: product.name,
    image: product.image || "",
    price: product.price,
    oldPrice: product.oldPrice,
    brand: product.brand || "",
    category: product.category || "",
    description: product.description || "",
    unit: product.unit || product.measurementUnit || product.quantityUnit || "",
    isAvailable: product.isAvailable !== false,
    shopId: resolvedShopId,
  };
  const storageKey = getRecentlyViewedStorageKey(userId);

  try {
    const existing = getRecentlyViewed(userId);
    const updated = [
      recentlyViewedProduct,
      ...existing.filter(
        (item) =>
          getId(item) !== productId || getId(item.shopId) !== resolvedShopId,
      ),
    ].slice(0, MAX_RECENTLY_VIEWED);
    localStorage.setItem(storageKey, JSON.stringify(updated));
  } catch (error) {
    console.warn("Unable to save recently viewed product:", error);
  }
};
