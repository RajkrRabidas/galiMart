import { useState } from "react";
import { useAuth } from "../context/AuthContext";

const readWishlist = (key) => {
  const stored = window.localStorage.getItem(key);
  if (!stored) return [];
  try {
    const ids = JSON.parse(stored);
    return Array.isArray(ids) ? ids.map(String) : [];
  } catch {
    return [];
  }
};

const useWishlist = (productId) => {
  const { user } = useAuth();
  const userId = user?._id || user?.id || "guest";
  const key = `galimart:wishlist:${userId}`;
  const id = String(productId || "");
  const [override, setOverride] = useState(null);
  const isFavorite = override?.key === key && override?.id === id
    ? override.value
    : readWishlist(key).includes(id);

  const toggleFavorite = () => {
    const ids = readWishlist(key);
    const next = !ids.includes(id);
    const nextIds = next ? [...ids, id] : ids.filter((savedId) => savedId !== id);
    window.localStorage.setItem(key, JSON.stringify(nextIds));
    setOverride({ key, id, value: next });
  };

  return { isFavorite, toggleFavorite };
};

export default useWishlist;
