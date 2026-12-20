import { motion } from "framer-motion";
import { ArrowRight, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { categories } from "./categorydata";

const CategorySection = () => {
  const navigate = useNavigate();
  const categoryScrollerRef = useRef(null);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const scroller = categoryScrollerRef.current;
    if (!scroller) return undefined;

    const updateScrollHint = () => {
      setCanScrollRight(
        scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1,
      );
    };

    updateScrollHint();
    scroller.addEventListener("scroll", updateScrollHint, { passive: true });
    window.addEventListener("resize", updateScrollHint);

    return () => {
      scroller.removeEventListener("scroll", updateScrollHint);
      window.removeEventListener("resize", updateScrollHint);
    };
  }, []);

  return (
    <section className="mt-6 rounded-[22px] bg-white px-4 py-4 shadow-[0_18px_45px_rgba(38,53,42,0.06)] ring-1 ring-[#EAE4D8] sm:p-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-black tracking-tight text-slate-900 sm:text-xl">Shop by Category</h2>
        </div>
        <button
          type="button"
          onClick={() => navigate("/category/restaurants")}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#173B25] transition hover:text-[#245536] sm:text-sm"
        >
          View All <ArrowRight size={16} />
        </button>
      </div>

      <div className="relative -mx-1 mt-4 sm:mx-0">
        <div
          ref={categoryScrollerRef}
          className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 md:grid-cols-6"
        >
          {categories.map((category, index) => (
            <motion.button
              type="button"
              key={category.id}
              onClick={() => navigate(`/category/${category.key}`)}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.05 }}
              whileHover={{ y: -3, scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className="group flex min-w-[82px] shrink-0 snap-start flex-col items-center rounded-[18px] border border-[#EAE4D8] bg-white px-2 py-3 text-center shadow-[0_8px_20px_rgba(38,53,42,0.05)] transition duration-300 hover:border-[#D2D9C9] hover:shadow-[0_14px_28px_rgba(38,53,42,0.10)] cursor-pointer sm:min-w-0 sm:p-4"
            >
              <span
                className={`inline-flex h-12 w-12 items-center justify-center overflow-hidden rounded-[16px] bg-gradient-to-br ${category.bg} shadow-[0_8px_18px_rgba(38,53,42,0.08)] ring-1 ring-white sm:h-14 sm:w-14 sm:rounded-[18px]`}
              >
                {category.image ? (
                  <img src={category.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full" />
                )}
              </span>
              <p className="mt-2 max-w-[74px] truncate text-[11px] font-bold text-slate-800 sm:max-w-none sm:text-sm">
                {category.title}
              </p>
            </motion.button>
          ))}
        </div>
        {canScrollRight && (
          <button
            type="button"
            onClick={() => categoryScrollerRef.current?.scrollBy({ left: 180, behavior: "smooth" })}
            className="absolute right-0 top-0 z-10 grid h-full w-10 place-items-center bg-gradient-to-l from-white via-white/90 to-transparent text-[#173B25] sm:hidden"
            aria-label="Scroll to more categories"
          >
          </button>
        )}
      </div>
    </section>
  );
};

export default CategorySection;
