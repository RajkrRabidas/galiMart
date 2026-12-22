import api from "./axios";

// Add To Cart
export const addToCart = async (shopId, itemId, variantId = null) => {
  const response = await api.post(
    "/cart/add-to-card",
    { shopId, itemId, variantId }
  );

  return response.data;
};

// Fetch Cart
export const fetchCart = async () => {
  const response = await api.post(
    "/cart/all-cart"
  );

  return response.data;
};

// Increase Quantity
export const incrementCart = async (itemId, variantId = null) => {
  const response = await api.put(
    "/cart/inc",
    { itemId, variantId }
  );

  return response.data;
};

// Decrease Quantity
export const decrementCart = async (itemId, variantId = null) => {
  const response = await api.put(
    "/cart/dec",
    { itemId, variantId }
  );

  return response.data;
};

// Clear Cart
export const clearCart = async () => {
  const response = await api.delete(
    "/cart/clear-cart"
  );

  return response.data;
};