import { useEffect, useState } from "react";
import { LoaderCircle, RotateCcw, X, XCircle } from "lucide-react";
import {
  CUSTOMER_CANCEL_REASONS,
  RETURN_REASONS,
  SELLER_CANCEL_REASONS,
} from "../../utils/orderPolicies";

const formatCurrency = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

const OrderActionModalContent = ({
  mode,
  role,
  order,
  submitting,
  onClose,
  onConfirm,
}) => {
  const [selectedReason, setSelectedReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [submitting, onClose]);

  const isReturn = mode === "return";
  const reasons = isReturn
    ? RETURN_REASONS
    : role === "seller"
      ? SELLER_CANCEL_REASONS
      : CUSTOMER_CANCEL_REASONS;

  const isPaidOnline =
    order.paymentMethod === "razorpay" && order.paymentStatus === "paid";
  const amount = order.customerPayable || order.totalAmount || 0;
  const orderCode = String(order._id || order.id || "").slice(-6).toUpperCase();

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!selectedReason) {
      setError(
        isReturn
          ? "Please select a reason for returning this order."
          : "Please select a reason for cancelling this order.",
      );
      return;
    }
    if (selectedReason === "Other" && !note.trim()) {
      setError("Please add a brief note explaining your reason.");
      return;
    }
    setError("");
    onConfirm({ reason: selectedReason, note: note.trim() });
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-[#102317]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={() => !submitting && onClose()}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-action-modal-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg rounded-t-[28px] border border-[#EAE4D8] bg-[#FFFDF8] p-5 shadow-2xl sm:rounded-[28px] sm:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${
                isReturn
                  ? "bg-amber-100 text-amber-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {isReturn ? <RotateCcw size={19} /> : <XCircle size={19} />}
            </span>
            <div>
              <h2
                id="order-action-modal-title"
                className="text-lg font-black text-[#173B25]"
              >
                {isReturn ? "Request Easy Return" : "Cancel Order"}
              </h2>
              <p className="text-xs text-[#778276]">
                Order #{orderCode} · {formatCurrency(amount)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="grid h-9 w-9 place-items-center rounded-full text-[#778276] transition hover:bg-[#F0ECE3] hover:text-[#26352A] disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#778276]">
              Select a reason
            </p>
            <div className="flex flex-wrap gap-2">
              {reasons.map((reason) => {
                const active = selectedReason === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setSelectedReason(reason);
                      setError("");
                    }}
                    className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition cursor-pointer sm:text-sm ${
                      active
                        ? isReturn
                          ? "border-amber-600 bg-amber-50 text-amber-900"
                          : "border-red-600 bg-red-50 text-red-800"
                        : "border-[#EAE4D8] bg-white text-[#26352A] hover:border-[#B9C9B6]"
                    }`}
                  >
                    {reason}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#59665B]">
              Additional details {selectedReason === "Other" ? "(required)" : "(optional)"}
            </span>
            <textarea
              rows={2}
              maxLength={400}
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                setError("");
              }}
              placeholder={
                isReturn
                  ? "Describe the issue so the store can approve your return quickly..."
                  : "Any note you'd like to share..."
              }
              className="w-full rounded-xl border border-[#EAE4D8] bg-white px-3.5 py-2.5 text-sm text-[#26352A] outline-none transition placeholder:text-[#98A197] focus:border-[#173B25] focus:ring-2 focus:ring-[#173B25]/10"
            />
          </label>

          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs leading-5 ${
              isReturn
                ? "border-amber-200 bg-amber-50/70 text-amber-900"
                : isPaidOnline
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                  : "border-[#EAE4D8] bg-[#F8F1E3]/70 text-[#59665B]"
            }`}
          >
            {isReturn ? (
              <>
                Once the store approves your return, a refund of{" "}
                <strong>{formatCurrency(amount)}</strong> will be initiated{" "}
                {isPaidOnline ? "to your original payment method." : "for your order."}
              </>
            ) : isPaidOnline ? (
              <>
                <strong>{formatCurrency(amount)}</strong> will be refunded to your original Razorpay payment method within 3–5 business days.
              </>
            ) : (
              <>
                No payment has been collected for this COD order. It will be cancelled immediately.
              </>
            )}
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-600" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-11 rounded-xl border border-[#EAE4D8] bg-white px-5 text-sm font-bold text-[#59665B] transition hover:bg-[#F8F5EE] disabled:opacity-50"
            >
              Keep Order
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white transition disabled:cursor-wait disabled:opacity-70 cursor-pointer ${
                isReturn
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-red-600 hover:bg-red-700"
              }`}
            >
              {submitting && <LoaderCircle size={16} className="animate-spin" />}
              {submitting
                ? isReturn
                  ? "Submitting..."
                  : "Cancelling..."
                : isReturn
                  ? "Submit Return Request"
                  : "Confirm Cancellation"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

const OrderActionModal = ({
  open,
  mode = "cancel",
  role = "user",
  order,
  submitting = false,
  onClose,
  onConfirm,
}) => {
  if (!open || !order) return null;
  const orderKey = `${order._id || order.id || ""}-${mode}`;
  return (
    <OrderActionModalContent
      key={orderKey}
      mode={mode}
      role={role}
      order={order}
      submitting={submitting}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
};

export default OrderActionModal;
