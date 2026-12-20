import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Pagination } from "swiper/modules";
import { ArrowRight } from "lucide-react";
import "swiper/css";
import "swiper/css/pagination";

const banners = [
  {
    title: "Farm Fresh Vegetables",
    subtitle: "Straight from local farms to your home",
    offer: "100% Organic",
    image: "https://images.unsplash.com/photo-1542838132-92c53300491e?w=900",
    color: "from-[#EDF4DF] via-[#DCE9C9] to-[#F2EBD8]",
  },
  {
    title: "Fresh picks today",
    subtitle: "Farm fresh, handpicked for you",
    offer: "30% OFF",
    image: "https://media.istockphoto.com/id/1397850285/photo/healthy-food-background-healthy-food-in-paper-bag-vegetables-and-fruits-on-white-food.jpg?s=612x612&w=0&k=20&c=GsSEIpFj8gyj65Owffe3xebvhORO-Nvd9Ms6c5tYIEQ=",
    color: "from-[#cdedd8] via-[#8dd2ac] to-[#50a86f]",
  },
];

const Banner = () => (
  <Swiper
    modules={[Autoplay, Pagination]}
    autoplay={{ delay: 3500 }}
    pagination={{ clickable: true }}
    loop
    className="mt-5 overflow-hidden rounded-[22px]"
  >
    {banners.map((banner) => (
      <SwiperSlide key={banner.title}>
        <div
          className={`relative flex min-h-[220px] overflow-hidden rounded-[22px] border border-[#EAE4D8] bg-linear-to-r ${banner.color} bg-cover bg-center shadow-[0_18px_45px_rgba(38,53,42,0.10)] sm:min-h-[260px]`}
        >
          <img
            src={banner.image}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />

          <div className="absolute inset-0 bg-linear-to-r from-[#F1E9D9]/75 via-[#F1E9D9]/78 to-transparent sm:from-[#F1E9D9]/92 sm:via-[#F1E9D9]/58 sm:to-transparent" />
          <div className="relative z-10 flex max-w-[68%] flex-col items-start justify-center p-5 sm:max-w-[58%] sm:p-7">
            <span className="inline-flex rounded-full bg-[#173B25] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white shadow-sm">
              {banner.offer}
            </span>
            <div className="mt-4">
              <h2 className="max-w-[300px] text-2xl font-black leading-[1.05] text-[#26352A] sm:text-4xl">{banner.title}</h2>
              <p className="mt-3 max-w-[280px] text-sm leading-6 text-[#26352A]/75 sm:text-base">
                {banner.subtitle}
              </p>
            </div>
            <button className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[#173B25] px-5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(23,59,37,0.20)] transition-transform duration-300 hover:-translate-y-0.5 hover:bg-[#245536] cursor-pointer">
              Shop now
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </SwiperSlide>
    ))}
  </Swiper>
);

export default Banner;
