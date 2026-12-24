import { Pencil, Trash2, AlertCircle, Eye, EyeOff } from "lucide-react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { toggleMenuStatus } from "../../../api/menuApi";
import { motion } from "framer-motion";

const ProductCard = ({ product, onDelete, onToggleStatus, onPublish }) => {
  const navigate = useNavigate();
  const hasStock = ["groceries", "fashion", "electronics"].includes(product.shopType);
  const isLowStock = hasStock && product.stock && product.stock < 5 && product.stock > 0;
  const isAvailable = product?.isAvailable ?? true;
  const isOutOfStock = product.status === "draft" || !isAvailable || (hasStock && product.stock === 0);

  const handleToggleAvailability = async () => {
    try {
      await toggleMenuStatus(product._id);
      const nextValue = !isAvailable;
      onToggleStatus?.(product._id);
      toast.success(`Product marked as ${nextValue ? "available" : "unavailable"}`);
    } catch (error) {
      console.error("Error toggling product status:", error);
      const message = error?.response?.data?.message || "Failed to update product status";
      toast.error(message);
    }
  };


  return (
    <motion.div
      layoutId={`seller-product-card-${product._id}`}
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 360, damping: 24 }}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#EAE4D8] bg-white shadow-sm transition-shadow duration-200 hover:shadow-lg"
    >
      {/* Image Container */}
      <div className="relative h-32 overflow-hidden bg-[#f0f3f0] sm:h-40">
        <img
          src={product.image}
          alt={product.name}
          className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${isOutOfStock ? "grayscale-100" : ""}`}
          onError={(e) => {
            e.target.src =
              "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'%3E%3Crect fill='%23e5e7eb' width='400' height='300'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-family='system-ui' font-size='24' fill='%239ca3af'%3ENo Image%3C/text%3E%3C/svg%3E";
          }}
        />

        {/* Availability Badge */}
        <div className="absolute top-3 right-3">
          {product.status === "draft" ? (
            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">Draft</span>
          ) : isOutOfStock ? (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-100 text-red-700 text-xs font-semibold rounded-full">
              <div className="w-2 h-2 bg-red-600 rounded-full" />
              Out of Stock
            </span>
          ) : isLowStock ? (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-100 text-amber-700 text-xs font-semibold rounded-full">
              <AlertCircle size={14} />
              Low Stock
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-100 text-green-700 text-xs font-semibold rounded-full">
              <div className="w-2 h-2 bg-green-600 rounded-full" />
              Available
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        {/* Name */}
        <h3 className="mb-1 line-clamp-2 text-sm font-bold text-[#26352A] sm:text-base">
          {product.name}
        </h3>

        {/* Category */}
        <p className="mb-2 line-clamp-1 text-xs text-[#778276] sm:mb-3 sm:text-sm">
          {product.category || "Uncategorized"}
        </p>

        {/* Price Section */}
        <div className="mb-2 flex items-center justify-between gap-1.5 sm:mb-3 sm:gap-2">
          <p className="text-lg font-bold text-[#173B25] sm:text-2xl">₹{product.price}</p>
          {product.originalPrice && (
            <p className="text-[10px] text-gray-400 line-through sm:text-sm">
              ₹{product.originalPrice}
            </p>
          )}

          {/* Availability Toggle */}

          {product.status !== "draft" && <button
            onClick={handleToggleAvailability}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-[#eef4ef] px-2.5 py-2 text-xs font-semibold text-[#173B25] transition-colors duration-200 hover:bg-[#e1ebe2] cursor-pointer sm:gap-2 sm:px-3 sm:py-2.5 sm:text-sm"
            aria-label={isAvailable ? "Mark product unavailable" : "Mark product available"}
          >
            {isAvailable ? <Eye size={16} /> : <EyeOff size={16} />}
            {/* <span className="hidden sm:inline">
              {isAvailable ? "Available" : "Unavailable"}
            </span> */}
          </button>}
          
        </div>

        {/* Stock Info */}
        {hasStock && product.stock !== undefined && (
          <p className="mb-2 text-[11px] text-gray-600 sm:mb-4 sm:text-sm">
            {isOutOfStock ? (
              <span className="text-red-600 font-medium">Out of stock</span>
            ) : isLowStock ? (
              <span className="text-amber-600 font-medium">
                Only {product.stock} left
              </span>
            ) : (
              <span>Stock: {product.stock} units</span>
            )}
          </p>
        )}

        {/* Divider */}
        <div className="my-2 border-t border-[#EAE4D8] sm:my-3" />

        {/* Action Buttons */}
        <div className="mt-auto flex gap-1.5 sm:gap-2">
          <button
            onClick={() =>
              navigate(`/seller/edit-product/${product._id}`)
            }
            className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#eef4ef] px-2 py-2 text-xs font-semibold text-[#173B25] transition-colors duration-200 hover:bg-[#e1ebe2] sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm"
            aria-label="Edit product"
          >
            <Pencil size={16} />
            <span className="hidden sm:inline">Edit</span>
          </button>
          {product.status === "draft" && <button onClick={() => onPublish?.(product._id)} className="flex-1 rounded-lg bg-[#eef4ef] px-2 py-2 text-[11px] font-semibold text-[#173B25] hover:bg-[#e1ebe2] sm:px-3 sm:py-2.5 sm:text-sm" aria-label="Publish listing">Publish</button>}
          <button
            onClick={() => onDelete(product._id, product.name)}
            className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-red-50 px-2 py-2 text-xs font-semibold text-red-600 transition-colors duration-200 hover:bg-red-100 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm"
            aria-label="Delete product"
          >
            <Trash2 size={16} />
            <span className="hidden sm:inline">Delete</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default ProductCard;