import { createContext, useContext, useState, useEffect, useRef } from "react";
import { addToCart as addToCartApi, fetchCart as fetchCartApi, incrementCart as incrementCartApi, decrementCart as decrementCartApi, clearCart as clearCartApi } from "../api/cartApi";
import toast from "react-hot-toast";

const CartContext = createContext();

export const CartProvider = ({ children }) => {

  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const inFlightAdds = useRef(new Set());

  const loadCart = async () => {
    try {
      setLoading(true);
      const data = await fetchCartApi();
      if (data?.cart) {
        setCartItems(data.cart);
      }
    } catch (error) {
      console.error("Error loading cart:", error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch cart on mount.
  useEffect(() => {
    const timer = window.setTimeout(loadCart, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const addToCart = async (product, quantity = 1, selectedVariant = null) => {
    let requestKey;
    let acquiredLock = false;
    try {
      // Need shopId and itemId for backend
      const shopId = product.shopId || product.shop?._id;
      const itemId = product._id || product.id;
      const variantId = selectedVariant?.sku || null;
      const quantityToAdd = Math.max(1, Math.floor(Number(quantity) || 1));

      if (!shopId || !itemId) {
        toast.error("Invalid product data");
        return false;
      }

      requestKey = `${shopId}:${itemId}:${variantId || ""}`;
      if (inFlightAdds.current.has(requestKey)) return false;

      inFlightAdds.current.add(requestKey);
      acquiredLock = true;
      setLoading(true);
      let response;
      for (let count = 0; count < quantityToAdd; count += 1) {
        response = await addToCartApi(shopId, itemId, variantId);
        if (!response.success) {
          toast.error(response.message || "Failed to add to cart");
          return false;
        }
      }

      await loadCart();
      toast.success(response.message || "Added to Cart");
      return true;
    } catch (error) {
      console.error("Error adding to cart:", error?.response?.data?.message || error.message);
      toast.error(error?.response?.data?.message || "Failed to add to cart");
      return false;
    } finally {
      if (acquiredLock) {
        inFlightAdds.current.delete(requestKey);
        setLoading(inFlightAdds.current.size > 0);
      }
    }
  };

  const removeFromCart = async (itemId, variantId = null) => {
    try {
      setLoading(true);
      await decrementCartApi(itemId, variantId);
      await loadCart();
      toast.success("Removed from cart");
    } catch (error) {
      console.error("Error removing from cart:", error);
      toast.error("Failed to remove from cart");
    } finally {
      setLoading(false);
    }
  };

  const clearCart = async () => {
    try {
      setLoading(true);
      await clearCartApi();
      setCartItems([]);
      toast.success("Cart cleared");
    } catch (error) {
      console.error("Error clearing cart:", error);
      toast.error("Failed to clear cart");
    } finally {
      setLoading(false);
    }
  };

  const increaseQuantity = async (itemId, variantId = null) => {
    try {
      setLoading(true);
      await incrementCartApi(itemId, variantId);
      await loadCart();
      toast.success("Quantity increased");
    } catch (error) {
      console.error("Error increasing quantity:", error);
      toast.error("Failed to increase quantity");
    } finally {
      setLoading(false);
    }
  };

  const decreaseQuantity = async (itemId, variantId = null) => {
    try {
      setLoading(true);
      await decrementCartApi(itemId, variantId);
      await loadCart();
    } catch (error) {
      console.error("Error decreasing quantity:", error);
      toast.error("Failed to decrease quantity");
    } finally {
      setLoading(false);
    }
  };

  const subtotal = cartItems.reduce(
    (total, item) => total + (item.variantSnapshot?.price ?? item.itemId?.price ?? 0) * item.quantity,
    0
  );

  const delivery = subtotal === 0 ? 0 : subtotal > 300 ? 0 : 30;
  const platformFee = subtotal === 0 ? 0 : 7;
  const totalPrice = subtotal + delivery + platformFee;

  return (

    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        removeFromCart,
        increaseQuantity,
        decreaseQuantity,
        clearCart,
        subtotal,
        delivery,
        platformFee,
        totalPrice,
        loading,
      }}
    >

      {children}

    </CartContext.Provider>

  );

};

export const useCart = () => useContext(CartContext);