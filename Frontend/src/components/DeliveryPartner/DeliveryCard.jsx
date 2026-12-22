import { MapPin, Phone, Store, Truck } from "lucide-react";

const DeliveryCard = ({ order, actionLabel, onAction, disabled = false, assigned = false, loading = false }) => {
  const address = order.deliveryAddress?.formattedAddress;
  const mapPoint = order.deliveryAddress?.latitude && order.deliveryAddress?.longitude
    ? `${order.deliveryAddress.latitude},${order.deliveryAddress.longitude}`
    : null;

  return <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
      <div><p className="flex items-center gap-2 text-lg font-black text-slate-900"><Store size={18} className="text-emerald-700" />{order.shopName || "Store pickup"}</p><p className="mt-1 text-xs text-slate-500">Order #{String(order._id || order.orderId || "").slice(-6).toUpperCase()}</p></div>
      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold capitalize text-emerald-800">{String(order.status || "").replaceAll("_", " ")}</span>
    </div>
    <div className="space-y-4 p-5">
      <div className="rounded-2xl bg-slate-50 p-4 text-sm">
        <p className="flex items-center gap-2 font-bold text-slate-800"><Store size={15} />Pickup</p>
        <p className="mt-1 text-slate-600">{order.pickupAddress || "Pickup address unavailable"}</p>
        {order.pickupInstructions && <p className="mt-2 text-xs text-slate-500">Instructions: {order.pickupInstructions}</p>}
      </div>
      {assigned && <div className="rounded-2xl bg-slate-50 p-4 text-sm">
        <p className="flex items-center gap-2 font-bold text-slate-800"><MapPin size={15} />Deliver to {order.customerName || order.deliveryAddress?.fullName || "Customer"}</p>
        <p className="mt-1 text-slate-600">{address || "Delivery address unavailable"}</p>
        {order.deliveryInstructions && <p className="mt-2 text-xs text-slate-500">Instructions: {order.deliveryInstructions}</p>}
        {mapPoint && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapPoint)}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 font-semibold text-blue-700"><MapPin size={14} />Open directions</a>}
        {order.customerPhone && <a href={`tel:${order.customerPhone}`} className="mt-3 flex w-fit items-center gap-2 rounded-xl border border-emerald-700 px-3 py-2 font-semibold text-emerald-800"><Phone size={15} />Call customer</a>}
      </div>}
      {(order.items || []).length > 0 && <div>
        <p className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800"><Truck size={15} />Items for delivery</p>
        <div className="space-y-2">{(order.items || []).map((item, index) => <div key={`${item.name}-${index}`} className="flex items-center gap-3 rounded-xl border border-slate-100 p-2.5">
          {item.image && <img src={item.image} alt="" className="h-12 w-12 rounded-lg object-cover" />}
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-800">{item.name}</p>{item.variant && <p className="text-xs text-slate-500">{[item.variant.size, item.variant.colour, item.variant.sku].filter(Boolean).join(" · ")}</p>}</div>
          <span className="text-sm font-bold">×{item.quantity}</span>
        </div>)}</div>
      </div>}
      {assigned && order.cashToCollect > 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-900">Collect ₹{Number(order.cashToCollect).toLocaleString("en-IN")} cash on delivery.</p>}
      {actionLabel && <button type="button" disabled={disabled || loading} onClick={onAction} className="w-full rounded-2xl bg-emerald-700 px-4 py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{loading ? "Updating…" : actionLabel}</button>}
    </div>
  </article>;
};

export default DeliveryCard;
