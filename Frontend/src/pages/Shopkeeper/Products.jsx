import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Package, AlertCircle, CheckCircle, Pencil, Trash2, ShoppingBag } from "lucide-react";
import toast from "react-hot-toast";
import ProductCard from "../../components/Shopkeeper/Products/ProductCard";
import ProductHeader from "../../components/Shopkeeper/Products/ProductHeader";
import DeleteConfirmationModal from "../../components/Shopkeeper/Products/DeleteConfirmationModal";
import LoadingSkeletons from "../../components/Shopkeeper/Products/LoadingSkeletons";
import { useShops } from "../../context/ShopContext";
import { getMyListings, deleteMenuItem, publishListing } from "../../api/menuApi";
import BottomNavbar from "../../components/Shopkeeper/BottomNavbar";
import DashboardHeader from "../../components/Shopkeeper/Dashboard/DashboardHeader";
import { toggleMenuStatus } from "../../api/menuApi";

const Products = () => {
  const { getMyShop } = useShops();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [shop, setShop] = useState(null);

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [selectedAvailability, setSelectedAvailability] = useState("all");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    productId: null,
    productName: "",
  });

  // Load products
  useEffect(() => {
    const loadProducts = async () => {
      try {
        let shop = await getMyShop();
        setShop(shop);
        if (!shop) {
          setLoading(false);
          return;
        }

        setProducts(await getMyListings());
      } catch (error) {
        console.log("Error loading products:", error);
        toast.error("Failed to load products");
      } finally {
        setLoading(false);
      }
    };

    loadProducts();
  }, [getMyShop]);

  // Filter products based on search and availability
  const filteredProducts = useMemo(() => {
    const hasStock = ["groceries", "fashion", "electronics"].includes(shop?.shopType);
    let filtered = products.filter((product) =>
      product.name.toLowerCase().includes(search.toLowerCase())
    );

    // Apply availability filter
    if (selectedAvailability !== "all") {
      filtered = filtered.filter((product) => {
        if (selectedAvailability === "available") {
          return product.isAvailable && (!hasStock || product.stock > 0);
        }
        if (selectedAvailability === "out-of-stock") {
          return !product.isAvailable || (hasStock && product.stock === 0);
        }
        if (selectedAvailability === "low-stock") {
          return hasStock && product.stock > 0 && product.stock < 5;
        }
        return true;
      });
    }

    return filtered;
  }, [products, search, selectedAvailability, shop?.shopType]);

  // Calculate summary stats
  const stats = useMemo(() => {
    const hasStock = ["groceries", "fashion", "medicine", "electronics"].includes(shop?.shopType);
    const totalProducts = products.length;
    const availableProducts = products.filter(
      (p) => p.isAvailable && (!hasStock || p.stock > 0)
    ).length;
    const outOfStockProducts = products.filter(
      (p) => !p.isAvailable || (hasStock && p.stock === 0)
    ).length;
    const lowStockProducts = products.filter(
      (p) => hasStock && p.isAvailable && p.stock > 0 && p.stock < 5
    ).length;

    return {
      totalProducts,
      availableProducts,
      outOfStockProducts,
      lowStockProducts,
    };
  }, [products, shop?.shopType]);

  // Handle delete
  const handleDeleteClick = (productId, productName) => {
    setDeleteModal({
      isOpen: true,
      productId,
      productName,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal.productId) return;

    setDeleting(true);
    try {
      await deleteMenuItem(deleteModal.productId);
      setProducts((prevProducts) =>
        prevProducts.filter((p) => p._id !== deleteModal.productId)
      );
      toast.success("Product deleted successfully");
      setDeleteModal({ isOpen: false, productId: null, productName: "" });
    } catch (error) {
      console.log("Error deleting product:", error);
      toast.error("Failed to delete product");
    } finally {
      setDeleting(false);
    }
  };

  const handleCancelDelete = () => {
    setDeleteModal({ isOpen: false, productId: null, productName: "" });
  };

  const handleToggleStatus = (productId) => {
    setProducts((prevProducts) =>
      prevProducts.map((product) =>
        product._id === productId
          ? { ...product, isAvailable: !product.isAvailable }
          : product
      )
    );
  };

  const handlePublish = async (productId) => {
    try {
      const { listing } = await publishListing(productId);
      setProducts((current) => current.map((product) => product._id === productId ? listing : product));
      toast.success("Listing published successfully");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to publish listing");
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen from-emerald-50 via-white to-slate-100 pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <DashboardHeader
            shop={shop}
            isOpen={shop?.isOpen}
            hideStatusCard
            title="Products"
            subtitle="Loading your inventory..."
            searchValue={search}
            onSearchChange={setSearch}
          />
          <LoadingSkeletons count={6} />
        </div>
      </div>
    );
  }

  // Empty state - no products at all
  if (products.length === 0) {
    return (
      <div className="min-h-screen from-emerald-50 via-white to-slate-100 pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <DashboardHeader
            shop={shop}
            isOpen={shop?.isOpen}
            hideStatusCard
            title="Products"
            subtitle="Manage your inventory and catalog"
            searchValue={search}
            onSearchChange={setSearch}
          />

          {/* Empty State */}
          <div className="bg-white rounded-3xl shadow-md p-12 md:p-16 text-center max-w-md mx-auto">
            <div className="flex justify-center mb-6">
              <div className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center">
                <Package size={48} className="text-emerald-600" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-3">
              No products yet
            </h2>
            <p className="text-gray-600 mb-8 leading-relaxed">
              Start adding products to your shop and show them to your
              customers. Build your inventory and grow your business.
            </p>
            <button
              onClick={() =>
                window.location.href = "/seller/add-product"
              }
              className="px-8 py-4 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700 transition-all duration-200 shadow-md hover:shadow-lg inline-flex items-center gap-2 cursor-pointer"
            >
              <Package size={20} />
              Add Your First Product
            </button>
          </div>
        </div>
        <BottomNavbar />
      </div>
    );
  }

  // Main page
  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <DashboardHeader
          shop={shop}
          isOpen={shop?.isOpen}
          hideStatusCard
          title="Products"
          subtitle="Manage your inventory and catalog"
          searchValue={search}
          onSearchChange={setSearch}
        />

        {/* Summary Stats */}
        <div className="grid grid-cols-2 gap-3 mb-5 lg:grid-cols-4">
          {[
            { label: "Total Products", value: stats.totalProducts, note: "Total products", icon: Package, iconClass: "text-sky-600", valueClass: "text-slate-900" },
            { label: "Available", value: stats.availableProducts, note: "Ready to sell", icon: CheckCircle, iconClass: "text-emerald-600", valueClass: "text-slate-900" },
            { label: "Out of Stock", value: stats.outOfStockProducts, note: "Requires attention", icon: AlertCircle, iconClass: "text-rose-600", valueClass: "text-slate-900" },
            { label: "Low Stock", value: stats.lowStockProducts, note: "Below 5 units", icon: ShoppingBag, iconClass: "text-amber-600", valueClass: "text-slate-900" },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-slate-200/70 bg-white px-4 py-4 shadow-sm">
              <div className="flex items-start justify-between">
                <p className="text-xs font-medium text-slate-500">{item.label}</p>
                <item.icon size={16} className={item.iconClass} />
              </div>
              <p className={`mt-2 text-2xl font-black ${item.valueClass}`}>{item.value}</p>
              <p className="mt-1 text-[11px] text-slate-400">{item.note}</p>
            </div>
          ))}
        </div>

        {/* Search and Filter Toolbar */}
        <ProductHeader
          search={search}
          setSearch={setSearch}
          selectedAvailability={selectedAvailability}
          setSelectedAvailability={setSelectedAvailability}
        />

        {/* Search Results Empty State */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-3xl shadow-md p-12 md:p-16 text-center max-w-md mx-auto">
            <div className="flex justify-center mb-6">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center">
                <Package size={40} className="text-gray-400" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-3">
              No products found
            </h2>
            <p className="text-gray-600 mb-6">
              Try changing your filters or search query to find products.
            </p>
            <button
              onClick={() => {
                setSearch("");
                setSelectedAvailability("all");
              }}
              className="px-6 py-2 bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 transition-all duration-200 inline-flex items-center gap-2 cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="grid grid-cols-1 gap-4 md:hidden">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product._id}
                  product={product}
                  onDelete={handleDeleteClick}
                  onToggleStatus={handleToggleStatus}
                  onPublish={handlePublish}
                />
              ))}
            </div>

            {/* Desktop inventory table */}
            <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:block">
              <div className="grid grid-cols-[minmax(220px,1.7fr)_minmax(100px,0.8fr)_minmax(110px,0.8fr)_70px_90px_90px_86px] items-center gap-3 border-b border-slate-200 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <span>Product</span>
                <span>ID</span>
                <span>Last updated</span>
                <span>Stock</span>
                <span>Available</span>
                <span>Status</span>
                <span className="text-right">Action</span>
              </div>

              {filteredProducts.map((product) => {
                const hasStock = ["groceries", "fashion", "electronics"].includes(shop?.shopType);
                const outOfStock = !product.isAvailable || (hasStock && Number(product.stock) === 0);
                const lowStock = Number(product.stock) > 0 && Number(product.stock) < 5;
                const statusLabel = product.status === "draft" ? "Draft" : outOfStock ? "Out of Stock" : lowStock ? "Low Stock" : "Available";
                const statusClass = product.status === "draft"
                  ? "bg-slate-100 text-slate-700"
                  : outOfStock
                    ? "bg-rose-50 text-rose-700"
                    : lowStock
                    ? "bg-amber-50 text-amber-700"
                    : "bg-emerald-50 text-emerald-700";

                return (
                  <div
                    key={product._id}
                    className="grid grid-cols-[minmax(220px,1.7fr)_minmax(100px,0.8fr)_minmax(110px,0.8fr)_70px_90px_90px_86px] items-center gap-3 border-b border-slate-100 px-4 py-3 text-sm last:border-b-0 hover:bg-slate-50/70"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={product.image}
                        alt={product.name}
                        className="h-12 w-12 rounded-lg object-cover ring-1 ring-slate-200"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-800">{product.name}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{product.category || "Uncategorized"}</p>
                      </div>
                    </div>
                    <span className="text-xs text-slate-500">#{String(product._id).slice(-6).toUpperCase()}</span>
                    <span className="text-xs text-slate-500">
                      {product.updatedAt
                        ? new Date(product.updatedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
                        : "-"}
                    </span>
                    <span className="font-semibold text-slate-700">{hasStock ? product.stock ?? 0 : "-"}</span>
                    {product.status === "draft" ? <span className="text-xs text-slate-400">Not published</span> : <button
                      type="button"
                      onClick={async () => {
                        try {
                          await toggleMenuStatus(product._id);
                          handleToggleStatus(product._id);
                          toast.success(`Product marked as ${product.isAvailable ? "unavailable" : "available"}`);
                        } catch (error) {
                          toast.error(error?.response?.data?.message || "Failed to update product status");
                        }
                      }}
                      className={`relative h-5 w-9 rounded-full transition ${product.isAvailable ? "bg-emerald-500" : "bg-slate-300"}`}
                      aria-label={product.isAvailable ? "Mark unavailable" : "Mark available"}
                    >
                      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${product.isAvailable ? "left-[18px]" : "left-0.5"}`} />
                    </button>}
                    <span className={`w-fit rounded-full px-2 py-1 text-[10px] font-bold ${statusClass}`}>
                      {statusLabel}
                    </span>
                    <div className="flex justify-end gap-1">
                      {product.status === "draft" && <button type="button" onClick={() => handlePublish(product._id)} className="rounded-lg px-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">Publish</button>}
                      <button
                        type="button"
                        onClick={() => navigate(`/seller/edit-product/${product._id}`)}
                        className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                        aria-label={`Edit ${product.name}`}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClick(product._id, product.name)}
                        className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Delete ${product.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Results count */}
            <p className="text-center text-gray-600 text-sm mt-8">
              Showing {filteredProducts.length} of {products.length} products
            </p>
          </>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={deleteModal.isOpen}
        productName={deleteModal.productName}
        isDeleting={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
      />

      {/* Bottom Navigation */}
      <BottomNavbar />
    </div>
  );
};

export default Products;