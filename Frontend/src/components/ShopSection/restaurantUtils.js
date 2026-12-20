export const getRestaurantCuisineLabels = (shop, menuItems = []) => {
  const providedCuisines = [
    shop.cuisine,
    shop.cuisines,
    shop.category,
    shop.categories,
    shop.tags,
  ]
    .flatMap((value) => (Array.isArray(value) ? value : [value]))
    .filter((value) => typeof value === "string" && value.trim());
  const menuCategories = menuItems
    .map((item) => item.category || item.type)
    .filter((value) => typeof value === "string" && value.trim());

  return [...new Set([...providedCuisines, ...menuCategories])].slice(0, 3);
};
