import { Search, Mic } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

const SearchBar = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmedQuery = query.trim();
    navigate(trimmedQuery ? `/home?search=${encodeURIComponent(trimmedQuery)}` : "/home");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15, duration: 0.4 }}
      className="search-expand relative z-10 px-1"
    >
      <form
        onSubmit={handleSubmit}
        className="rounded-[22px] border border-[#EAE4D8] bg-white p-2 shadow-[0_16px_40px_rgba(38,53,42,0.10)]"
      >
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <label htmlFor="home-search" className="sr-only">
              Search products, shops and services
            </label>
            <Search
              size={20}
              className="absolute left-4 top-1/2 z-10 -translate-y-1/2 text-[#778276]"
            />
            <input
              id="home-search"
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search for fresh fruits, vegetables..."
              className="h-12 w-full rounded-[16px] border-0 pl-12 pr-12 text-sm text-[#26352A] outline-none transition duration-300 placeholder:text-[#778276]/80 focus:ring-4 focus:ring-[#173B25]/10"
            />
            <button
              type="button"
              className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#778276] transition hover:bg-white hover:text-[#173B25]"
              aria-label="Voice search"
            >
              <Mic size={18} />
            </button>
          </div>
        </div>
      </form>
    </motion.div>
  );
};

export default SearchBar;
