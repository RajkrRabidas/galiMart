import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Minus, Plus } from "lucide-react";
import { createPortal } from "react-dom";

let successfulAddsForFlight = 0;
let nextFlightId = 0;

const AddToCartControl = ({
  quantity,
  productName,
  disabled = false,
  addDisabled = false,
  thumbnailSrc,
  thumbnailRef,
  compact = false,
  mini = false,
  onAdd,
  onIncrease,
  onDecrease,
}) => {
  const [pending, setPending] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [flight, setFlight] = useState(null);
  const requestLock = useRef(false);
  const reduceMotion = useReducedMotion();
  const quantityWidth = mini ? 78 : compact ? 96 : 120;
  const controlHeightClass = mini ? "h-8" : "h-10";

  useEffect(() => {
    if (!showSuccess) return undefined;
    const timer = window.setTimeout(() => setShowSuccess(false), 300);
    return () => window.clearTimeout(timer);
  }, [showSuccess]);

  const flyThumbnailToCart = () => {
    if (reduceMotion || !thumbnailSrc || !thumbnailRef?.current) return;

    const sourceImage = thumbnailRef.current;
    if (!sourceImage.complete || !sourceImage.naturalWidth) return;

    const sourceRect = sourceImage.getBoundingClientRect();
    if (!sourceRect.width || !sourceRect.height) return;

    const sourceX = sourceRect.left + sourceRect.width / 2;
    const sourceY = sourceRect.top + sourceRect.height / 2;
    const target = Array.from(document.querySelectorAll("[data-cart-animation-target]"))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        if (
          !rect.width ||
          !rect.height ||
          rect.right < 0 ||
          rect.left > window.innerWidth ||
          rect.bottom < 0 ||
          rect.top > window.innerHeight ||
          style.display === "none" ||
          style.visibility === "hidden" ||
          Number(style.opacity) === 0
        ) {
          return null;
        }

        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        return { x, y, distance: Math.hypot(x - sourceX, y - sourceY) };
      })
      .filter(Boolean)
      .sort((first, second) => first.distance - second.distance)[0];

    if (!target) return;
    successfulAddsForFlight += 1;
    if ((successfulAddsForFlight - 1) % 3 !== 0) return;

    setFlight({
      id: ++nextFlightId,
      sourceX,
      sourceY,
      targetX: target.x,
      targetY: target.y,
    });
  };

  const handleAdd = async (event) => {
    event.stopPropagation();
    if (requestLock.current || disabled || addDisabled) return;

    requestLock.current = true;
    setPending(true);
    try {
      const added = await onAdd();
      if (added) {
        setShowSuccess(true);
        flyThumbnailToCart();
      }
    } finally {
      requestLock.current = false;
      setPending(false);
    }
  };

  const showQuantity = quantity > 0 && !pending && !showSuccess;

  return (
    <>
      <div
        className={`flex ${controlHeightClass} shrink-0 items-center justify-end ${mini ? "w-[78px]" : compact ? "w-[96px]" : "w-[124px]"}`}
        aria-live="polite"
        aria-atomic="true"
      >
        <AnimatePresence initial={false} mode="wait">
          {showQuantity ? (
            <motion.div
              key="quantity"
              initial={{ width: reduceMotion ? quantityWidth : 64, opacity: reduceMotion ? 1 : 0.7 }}
              animate={{ width: quantityWidth, opacity: 1 }}
              exit={{ width: reduceMotion ? quantityWidth : 64, opacity: reduceMotion ? 1 : 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
              className={`flex ${controlHeightClass} items-center justify-between overflow-hidden rounded-full bg-[#173B25] px-1 text-white shadow-[0_3px_10px_rgba(23,59,37,0.2)]`}
            >
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onDecrease();
                }}
                disabled={disabled}
                aria-label={`Decrease ${productName} quantity`}
                className={`grid ${mini ? "h-6 w-6" : "h-8 w-8"} shrink-0 place-items-center rounded-full text-white transition-colors hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50`}
              >
                <Minus size={mini ? 13 : 15} />
              </button>
              <span className={`text-center font-bold tabular-nums ${mini ? "min-w-4 text-xs" : "min-w-6 text-sm"}`}>{quantity}</span>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onIncrease();
                }}
                disabled={disabled}
                aria-label={`Increase ${productName} quantity`}
                className={`grid ${mini ? "h-6 w-6" : "h-8 w-8"} shrink-0 place-items-center rounded-full text-white transition-colors hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50`}
              >
                <Plus size={mini ? 13 : 15} />
              </button>
            </motion.div>
          ) : (
            <motion.button
              key="add"
              type="button"
              onClick={handleAdd}
              disabled={disabled || addDisabled || pending || showSuccess}
              whileTap={disabled || addDisabled || pending || showSuccess || reduceMotion ? undefined : { scale: 0.94 }}
              animate={{
                width: mini ? 72 : 96,
                ...(showSuccess && !reduceMotion
                  ? { scale: [1, 0.96, 1], boxShadow: ["0 3px 10px rgba(23,59,37,0.2)", "0 0 0 5px rgba(0,155,112,0.14)", "0 3px 10px rgba(23,59,37,0.2)"] }
                  : { scale: 1 }),
              }}
              initial={{ width: mini ? 52 : 58, opacity: reduceMotion ? 1 : 0 }}
              exit={{ width: reduceMotion ? (mini ? 72 : 96) : 58, opacity: reduceMotion ? 1 : 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
              className={`inline-flex ${controlHeightClass} items-center justify-center overflow-hidden rounded-full bg-[#173B25] font-bold text-white shadow-[0_3px_10px_rgba(23,59,37,0.2)] transition-colors hover:bg-[#245536] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009B70] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${mini ? "gap-1 px-2.5 text-[11px]" : "gap-1.5 px-4 text-xs"}`}
              aria-label={
                pending
                  ? `Adding ${productName}`
                  : showSuccess
                    ? `${productName} added`
                    : `Add ${productName} to cart`
              }
            >
              <AnimatePresence initial={false} mode="wait">
                <motion.span
                  key={showSuccess ? "check" : "plus"}
                  initial={reduceMotion ? false : { opacity: 0, rotate: -90 }}
                  animate={{ opacity: 1, rotate: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, rotate: 90 }}
                  transition={{ duration: reduceMotion ? 0 : 0.16 }}
                  className="inline-flex shrink-0"
                  aria-hidden="true"
                >
                  {showSuccess ? <Check size={mini ? 13 : 15} /> : <Plus size={mini ? 13 : 15} />}
                </motion.span>
              </AnimatePresence>
              <span className="whitespace-nowrap">
                {pending ? "Adding" : showSuccess ? "Added" : "Add"}
              </span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      {flight &&
        createPortal(
          <motion.img
            key={flight.id}
            src={thumbnailSrc}
            alt=""
            aria-hidden="true"
            initial={{ x: 0, y: 0, scale: 0.72, opacity: 0 }}
            animate={{
              x: flight.targetX - flight.sourceX,
              y: flight.targetY - flight.sourceY,
              scale: 0.5,
              opacity: [0, 1, 1, 0.15],
            }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            onAnimationComplete={() => setFlight(null)}
            className="pointer-events-none fixed z-[100] h-10 w-10 rounded-xl border-2 border-white object-cover shadow-[0_8px_20px_rgba(23,59,37,0.3)]"
            style={{
              top: flight.sourceY - 20,
              left: flight.sourceX - 20,
            }}
          />,
          document.body,
        )}
    </>
  );
};

export default AddToCartControl;
