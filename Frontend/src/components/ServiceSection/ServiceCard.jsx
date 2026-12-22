import { useState } from "react";
import { useNavigate } from "react-router-dom";

const ServiceCard = ({ service, onSelect, actionLabel = "View service" }) => {
  const navigate = useNavigate();
  const [imageFailed, setImageFailed] = useState(false);
  const serviceId = service._id || service.id;
  const details = service.categoryData || {};
  const image = service.image || service.images?.[0];
  const duration = details.duration || service.duration;
  const price = Number(service.price);
  const pricingLabel = details.pricingType === "quote"
    ? "Price on request"
    : Number.isFinite(price) && price > 0
      ? `₹${price.toLocaleString("en-IN")}${details.pricingType === "hourly" ? " / hour" : ""}`
      : "Contact for price";

  const openService = () => {
    if (onSelect) {
      onSelect(service);
      return;
    }

    navigate(`/service/${serviceId}`, { state: { service } });
  };

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#EAE4D8] bg-white shadow-sm transition-shadow hover:shadow-md">
      <button type="button" onClick={openService} className="group relative aspect-square w-full overflow-hidden bg-[#FFF9ED]" aria-label={`View ${service.name}`}>
        {image && !imageFailed ? (
          <img
            src={image}
            alt={service.name || "Service"}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm font-medium text-[#778276]">Image unavailable</div>
        )}
      </button>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="line-clamp-2 min-h-10 text-sm font-bold text-[#26352A] sm:text-base">{service.name}</p>
        <div className="mt-auto pt-3">
          <p className="text-base font-black text-[#173B25]">{pricingLabel}</p>
          {(duration || details.serviceArea) && (
            <p className="mt-1 truncate text-xs text-[#778276]">
              {[duration, details.serviceArea].filter(Boolean).join(" · ")}
            </p>
          )}
          <button
            type="button"
            onClick={openService}
            className="mt-3 min-h-9 w-full rounded-xl bg-[#173B25] px-3 text-xs font-bold text-white transition-colors hover:bg-[#245536] sm:text-sm"
          >
            {actionLabel}
          </button>
        </div>
      </div>
    </article>
  );
};

export default ServiceCard;
