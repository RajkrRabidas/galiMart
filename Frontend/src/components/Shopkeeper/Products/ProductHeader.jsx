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
      <div className="search-expand relative mb-4 w-full rounded-xl focus-within:ring-4 focus-within:ring-[#173B25]/10 md:hidden">
        <Search
          className="absolute left-4 top-4 text-[#778276]"
          size={20}
        />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products by name..."
          className="w-full rounded-xl border border-[#EAE4D8] bg-white py-3 pl-12 pr-4 text-[#26352A] transition-all focus:border-[#173B25] focus:outline-none"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-4 top-4 p-1 text-[#778276] hover:text-[#26352A]"
            aria-label="Clear search"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Filters and Add Button */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
        {/* Filter Chips */}
        <div
          role="group"
          aria-label="Filter products by availability"
          className="flex w-full min-w-0 flex-nowrap gap-2 overflow-x-auto overscroll-x-contain pb-2 touch-pan-x sm:w-auto"
        >
          {availabilityOptions.map((option) => (
            <button
              key={option.id}
              onClick={() => setSelectedAvailability(option.id)}
              aria-pressed={selectedAvailability === option.id}
              className={`relative flex shrink-0 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-all sm:px-4 sm:text-sm ${
                selectedAvailability === option.id
                  ? "text-white shadow-md"
                  : "border border-[#EAE4D8] bg-white text-[#526052] hover:bg-[#fbfcfa]"
              }`}
            >
              {selectedAvailability === option.id && (
                <motion.span
                  layoutId="seller-product-pill"
                  className="absolute inset-0 rounded-lg bg-[#173B25]"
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
          className="flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#173B25] px-5 py-3 font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#245536] hover:shadow-md"
        >
          <Plus size={20} />
          Add Product
        </button>
      </div>
    </div>
  );
};

export default ProductHeader;