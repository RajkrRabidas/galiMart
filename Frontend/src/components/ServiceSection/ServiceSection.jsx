import { motion } from "framer-motion";
import { ArrowRight, Clock3, Wrench } from "lucide-react";
import ServiceCard from "./ServiceCard";
import { useServices } from "../../context/ServiceContext";

const ServiceSection = () => {
  const { providers } = useServices();

  const services = providers.flatMap((provider) =>
    provider.services.map((service) => ({
      ...service,
      providerName: provider.businessName,
      providerCategory: provider.category,
    }))
  );

  return (
    <section className="mt-12 mb-28 rounded-4xl bg-white/90 p-5 shadow-[0_24px_50px_rgba(15,23,42,0.06)] sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Wrench size={24} className="text-emerald-600" />
            <div>
              <h2 className="text-2xl font-black text-slate-900">Nearby services</h2>
              <p className="text-sm text-slate-500 mt-1">Book trusted professionals near you.</p>
            </div>
          </div>
        </div>

        <button className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 transition hover:text-emerald-800 cursor-pointer">
          See all
          <ArrowRight size={18} />
        </button>
      </div>

      {services.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-4 flex items-center gap-3 rounded-2xl border border-[#EAE4D8] bg-[#FFF9ED] p-4"
        >
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-emerald-700">
            <Wrench size={21} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-slate-900">Local services are coming soon</h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              We&rsquo;re working to bring trusted professionals to your area.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-[10px] font-bold text-emerald-800 sm:text-xs">
            <Clock3 size={13} />
            Coming soon
          </span>
        </motion.div>
      ) : (
        <div className="mt-6 flex gap-6 overflow-x-auto pb-2 scrollbar-hide snap-x snap-mandatory">
          {services.map((service, index) => (
            <motion.div
              key={service.id}
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.07, duration: 0.35 }}
              className="w-[min(74vw,220px)] shrink-0 snap-start"
            >
              <ServiceCard service={service} />
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );
};

export default ServiceSection;
