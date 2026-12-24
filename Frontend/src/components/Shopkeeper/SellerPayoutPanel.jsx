import { useState } from "react";
import toast from "react-hot-toast";
import api from "../../api/axios";

const formatRupees = (amount) => Number(amount || 0).toLocaleString("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const SellerPayoutPanel = ({ payout, onRefresh }) => {
  const [amount, setAmount] = useState(payout?.balance?.toFixed(2) || "");
  const [submitting, setSubmitting] = useState(false);

  const submitRequest = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post("/shops/payout-requests", { amount: Number(amount) });
      toast.success(data.message || "Payout request submitted");
      try {
        await onRefresh();
      } catch (error) {
        console.error("Payout request was submitted, but balance refresh failed:", error);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to submit payout request");
    } finally {
      setSubmitting(false);
    }
  };

  if (!payout) return null;

  const activeRequest = payout.activePayoutRequest;

  return (
    <section className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-sm font-bold text-slate-900">Withdraw earnings</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-emerald-50 p-3">
          <p className="text-[10px] font-semibold uppercase text-emerald-800">Available</p>
          <p className="mt-1 text-base font-black text-emerald-900">₹{formatRupees(payout.balance)}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-[10px] font-semibold uppercase text-slate-500">Reserved</p>
          <p className="mt-1 text-base font-bold text-slate-800">₹{formatRupees(payout.reservedBalance)}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-[10px] font-semibold uppercase text-slate-500">Paid out</p>
          <p className="mt-1 text-base font-bold text-slate-800">₹{formatRupees(payout.paidBalance)}</p>
        </div>
      </div>

      {activeRequest ? (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
          <p className="font-semibold">
            Active request: ₹{formatRupees(activeRequest.amount)} · {activeRequest.status}
          </p>
          <p className="mt-1">Requested {new Date(activeRequest.createdAt).toLocaleString()}</p>
        </div>
      ) : payout.payoutEligible && payout.payoutDetails ? (
        <form onSubmit={submitRequest} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex-1 text-xs font-medium text-slate-700">
            Amount (₹)
            <input
              type="number"
              min="1"
              max={payout.balance}
              step="0.01"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5"
            />
          </label>
          <button
            type="submit"
            disabled={submitting || !amount || Number(amount) > payout.balance}
            className="rounded-lg bg-[#173B25] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#245536] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Submitting…" : "Request withdrawal"}
          </button>
        </form>
      ) : (
        <p className="mt-3 text-xs text-slate-600">
          {payout.payoutEligible
            ? "Add payout details above before requesting a withdrawal."
            : "Available earnings will appear here after a paid order is delivered."}
        </p>
      )}

      {payout.payoutRequests?.length > 0 && (
        <div className="mt-4">
          <h3 className="text-xs font-bold text-slate-800">Recent payout requests</h3>
          <ul className="mt-2 divide-y divide-slate-100">
            {payout.payoutRequests.map((request) => (
              <li key={request._id} className="flex flex-wrap justify-between gap-2 py-2.5 text-xs">
                <span>₹{formatRupees(request.amount)} · {request.status}</span>
                <span className="text-slate-500">
                  {request.status === "paid" && request.transferReference
                    ? `Reference: ${request.transferReference}`
                    : request.status === "rejected" && request.rejectionReason
                      ? request.rejectionReason
                      : new Date(request.createdAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 text-[10px] leading-4 text-slate-500">
        Transfers are made manually after admin review. One open request is allowed at a time.
      </p>
    </section>
  );
};

export default SellerPayoutPanel;
