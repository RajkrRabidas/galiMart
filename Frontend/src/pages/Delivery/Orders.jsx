import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import BottomNavbar from "../../components/DeliveryPartner/BottomNavbar";
import DeliveryCard from "../../components/DeliveryPartner/DeliveryCard";
import { acceptRiderOrder, fetchAvailableRiderOrders, fetchMyRiderOrders, updateRiderOrderStatus } from "../../api/orderApi";

const Orders = () => {
  const [availableOrders, setAvailableOrders] = useState([]);
  const [assignedOrders, setAssignedOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState("");

  const refreshOrders = useCallback(async () => {
    try {
      setError("");
      const [availableResponse, assignedResponse] = await Promise.all([
        fetchAvailableRiderOrders(),
        fetchMyRiderOrders(),
      ]);
      setAvailableOrders(availableResponse.orders || []);
      setAssignedOrders(assignedResponse.orders || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load delivery orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(refreshOrders, 0);
    return () => window.clearTimeout(timer);
  }, [refreshOrders]);

  const acceptOrder = async (orderId) => {
    setActionId(orderId);
    try {
      await acceptRiderOrder(orderId);
      toast.success("Delivery accepted.");
      await refreshOrders();
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Unable to accept delivery.");
    } finally {
      setActionId("");
    }
  };

  const advanceOrder = async (order) => {
    const isCod = order.paymentMethod === "cod" && Number(order.cashToCollect) > 0;
    const cashCollected = isCod
      ? window.confirm(`Confirm you collected ₹${Number(order.cashToCollect).toLocaleString("en-IN")} from the customer.`)
      : false;
    if (isCod && !cashCollected) return;
    setActionId(order._id);
    try {
      await updateRiderOrderStatus(order._id, { cashCollected });
      toast.success(order.status === "rider_assigned" ? "Pickup confirmed." : "Delivery completed.");
      await refreshOrders();
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Unable to update delivery.");
    } finally {
      setActionId("");
    }
  };

  const actionFor = (order) => order.status === "rider_assigned"
    ? "Confirm pickup"
    : order.status === "picked_up"
      ? "Confirm delivery"
      : "";

  return <div className="min-h-screen bg-slate-50 pb-24">
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between gap-3"><div><h1 className="text-3xl font-black text-slate-900">Delivery orders</h1><p className="mt-1 text-sm text-slate-600">View pickup and delivery information for assigned work.</p></div><button type="button" onClick={refreshOrders} className="rounded-xl border bg-white px-4 py-2 text-sm font-bold">Refresh</button></header>
      {loading ? <div className="rounded-2xl bg-white p-8 text-center text-slate-500">Loading deliveries…</div> : error ? <div role="alert" className="rounded-2xl border border-rose-200 bg-white p-6 text-center"><p className="font-semibold text-rose-700">{error}</p><button type="button" onClick={refreshOrders} className="mt-3 rounded-xl bg-emerald-700 px-4 py-2 text-white">Retry</button></div> : <>
        <section><h2 className="mb-4 text-xl font-black">Assigned to you</h2>{assignedOrders.length ? <div className="grid gap-4 md:grid-cols-2">{assignedOrders.map((order) => <DeliveryCard key={order._id} order={order} assigned actionLabel={actionFor(order)} loading={actionId === order._id} onAction={() => advanceOrder(order)} />)}</div> : <div className="rounded-2xl border border-dashed bg-white p-8 text-center text-slate-500">No active assigned deliveries.</div>}</section>
        <section><h2 className="mb-4 text-xl font-black">Available for pickup</h2>{availableOrders.length ? <div className="grid gap-4 md:grid-cols-2">{availableOrders.map((order) => <DeliveryCard key={order._id} order={order} actionLabel="Accept delivery" loading={actionId === order._id} onAction={() => acceptOrder(order._id)} />)}</div> : <div className="rounded-2xl border border-dashed bg-white p-8 text-center text-slate-500">No deliveries are available right now.</div>}</section>
      </>}
    </main>
    <BottomNavbar />
  </div>;
};

export default Orders;
