import { Search, Plus, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

const ProductHeader = ({
  search,
  setSearch,
  selectedAvailability,
  setSelectedAvailability,
}) => {
  const navigate = useNavigate();

  const availabilityOptions = [
    { id: "all", label: "All", icon: "📋" },
    { id: "available", label: "Available", icon: "✓" },
    { id: "out-of-stock", label: "Out of Stock", icon: "✕" },
    { id: "low-stock", label: "Low Stock", icon: "⚠" },
  ];

  return (
    <div className="mb-8">
      {/* Search Bar */}
      <div className="search-expand relative w-full mb-4 rounded-xl focus-within:ring-4 focus-within:ring-emerald-100/70 md:hidden">
        <Search
          className="absolute left-4 top-4 text-gray-400"
          size={20}
        />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products by name..."
          className="w-full border-2 border-gray-200 rounded-xl pl-12 pr-4 py-3 text-gray-900 transition-all focus:border-emerald-500 focus:outline-none"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 p-1"
            aria-label="Clear search"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Filters and Add Button */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
        {/* Filter Chips */}
        <div className="flex gap-2 overflow-x-auto pb-2 w-full sm:w-auto">
          {availabilityOptions.map((option) => (
            <button
              key={option.id}
              onClick={() => setSelectedAvailability(option.id)}
              className={`relative px-4 py-2 rounded-lg font-medium text-sm whitespace-nowrap transition-all flex items-center gap-1.5 overflow-hidden ${
                selectedAvailability === option.id
                  ? "text-white shadow-md"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {selectedAvailability === option.id && (
                <motion.span
                  layoutId="seller-product-pill"
                  className="absolute inset-0 rounded-lg bg-emerald-600"
                  transition={{ type: "spring", stiffness: 520, damping: 32 }}
                />
              )}
              <motion.span
                key={`icon-${option.id}-${selectedAvailability === option.id}`}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.16 }}
                className="relative z-10"
              >
                {option.icon}
              </motion.span>
              <motion.span
                key={`label-${option.id}-${selectedAvailability === option.id}`}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="relative z-10"
              >
                {option.label}
              </motion.span>
            </button>
          ))}
        </div>

        {/* Add Product Button */}
        <button
          onClick={() => navigate("/seller/add-product")}
          className="px-6 py-3 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700 transition-all duration-200 flex items-center gap-2 shadow-md hover:shadow-lg whitespace-nowrap"
        >
          <Plus size={20} />
          Add Product
        </button>
      </div>
    </div>
  );
};

export default ProductHeader;