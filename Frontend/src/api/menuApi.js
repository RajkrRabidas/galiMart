import api from "./axios";

// Add Item
export const addMenuItem = async (
  formData
) => {
  const response = await api.post(
    "/items/new-menu",
    formData,
    {
      headers: {
        "Content-Type":
          "multipart/form-data",
      },
    }
  );

  return response.data;
};

export const getMyListings = async () => {
  const response = await api.get("/items/my-listings");
  return response.data?.menuItems ?? [];
};

export const publishListing = async (id) => {
  const response = await api.patch(`/items/publish/${id}`);
  return response.data;
};

export const updateListing = async (id, formData) => {
  const response = await api.put(`/items/${id}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

// Get Items
export const getMenuItems = async (
  shopId
) => {
  const response = await api.get(
    `/items/all/${shopId}`
  );

  return response.data;
};

export const getNearbyBestsellers = async (shopIds) => {
  const response = await api.get("/items/bestsellers", {
    params: { shopIds: shopIds.join(",") },
  });

  return response.data?.bestsellers ?? [];
};

// Delete Item
export const deleteMenuItem = async (
  id
) => {
  const response = await api.delete(
    `/items/${id}`
  );

  return response.data;
};

// Toggle Item
export const toggleMenuStatus = async (
  id
) => {
  const response = await api.put(
    `/items/status/${id}`
  );

  return response.data;
};