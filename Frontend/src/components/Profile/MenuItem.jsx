import { ChevronRight } from "lucide-react";

const MenuItem = ({ icon: Icon, title, subtitle, onClick, badge, tone = "default" }) => {
  const isDanger = tone === "danger";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex min-h-[76px] w-full items-center justify-between gap-3 px-3 py-3.5 text-left transition-colors active:bg-[#F4F1E9] focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-[#009B70] motion-reduce:transition-none sm:px-4 ${
        isDanger ? "rounded-2xl bg-[#FCF7F5] hover:bg-[#FAEFEC]" : "rounded-2xl hover:bg-[#FAF8F2]"
      }`}
    >
      <span className="flex min-w-0 items-center gap-3.5">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[15px] ${
          isDanger ? "bg-[#FCE9E5] text-[#C24135]" : "bg-[#EAF4EA] text-[#007F5B]"
        }`}>
          <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className={`block truncate text-sm font-bold ${isDanger ? "text-[#B42318]" : "text-[#26352A]"}`}>{title}</span>
          <span className="mt-0.5 block truncate text-xs leading-5 text-[#778276]">{subtitle}</span>
        </span>
      </span>

      <span className="flex shrink-0 items-center gap-2.5">
        {badge !== null && badge !== undefined && (
          <span className={`grid min-h-6 min-w-6 place-items-center rounded-full px-1.5 text-[11px] font-bold ${
            isDanger ? "bg-[#FCE9E5] text-[#B42318]" : "bg-[#F2F1EA] text-[#59665B]"
          }`}>
            {badge}
          </span>
        )}
        {!isDanger && (
          <ChevronRight
            size={18}
            className="text-[#A0A99F] transition-transform group-hover:translate-x-0.5 group-active:translate-x-0.5 motion-reduce:transition-none"
            aria-hidden="true"
          />
        )}
      </span>
    </button>
  );
};

export default MenuItem;
