import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { CircleAlert, Clock3, LogOut, Mail, RefreshCw, ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useShops } from "../../context/ShopContext";

const VerificationPending = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { getMyShop } = useShops();
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getMyShop()
      .then((result) => {
        if (active) setShop(result);
      })
      .catch((loadError) => {
        if (active) {
          console.error("Unable to load shop verification status:", loadError);
          setError(loadError.response?.data?.message || "Unable to load your application status.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [attempt, getMyShop]);

  const handleLogout = async () => {
    try {
      await logout();
    } catch (logoutError) {
      console.error("Unable to log out:", logoutError);
    } finally {
      localStorage.removeItem("role");
      localStorage.removeItem("shopOwner");
      localStorage.removeItem("shopId");
      navigate("/login", { replace: true });
    }
  };

  const refreshStatus = () => {
    setError("");
    setLoading(true);
    setAttempt((current) => current + 1);
  };

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#202421] px-4 text-sm font-medium text-white">
        Loading your application...
      </div>
    );
  }

  if (error) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#202421] px-4 py-8 text-white">
        <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#2b302d] p-6 text-center shadow-2xl sm:p-8">
          <CircleAlert className="mx-auto text-amber-400" size={36} />
          <h1 className="mt-4 text-xl font-bold">Couldn&apos;t load your status</h1>
          <p className="mt-2 text-sm text-white/70">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError("");
              setLoading(true);
              setAttempt((current) => current + 1);
            }}
            className="mt-5 rounded-xl bg-[#173B25] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#245536]"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/5"
          >
            <LogOut size={16} /> Log out
          </button>
        </section>
      </main>
    );
  }

  if (!shop) return <Navigate to="/seller/create-shop" replace />;
  if (shop.isVerified && shop.status === "approved") {
    return <Navigate to="/seller/dashboard" replace />;
  }

  const rejected = shop.status === "rejected";
  const suspended = shop.status === "suspended";
  const title = rejected ? "Verification needs attention" : suspended ? "Shop access is paused" : "Thank you!";
  const description = rejected
    ? "We couldn’t approve your shop application yet. Contact GaliMart support for next steps."
    : suspended
      ? "Your shop is currently unavailable while our team reviews its status. Contact support for assistance."
      : "Your shop registration has been submitted. Our team will review your details and update your application status here.";
  const applicationId = shop._id ? `GM-${String(shop._id).slice(-6).toUpperCase()}` : "Pending";
  const statusLabel = rejected ? "Needs attention" : suspended ? "Suspended" : "Under review";
  const StatusIcon = rejected || suspended ? CircleAlert : Clock3;

  return (
    <main className="grid min-h-screen place-items-center bg-[#202421] px-3 py-6 text-white sm:px-5">
      <section className="w-full max-w-xl rounded-3xl border border-white/10 bg-[#2b302d] p-5 shadow-2xl sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className={`grid h-16 w-16 place-items-center rounded-full ${rejected || suspended ? "bg-rose-100 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
            {rejected || suspended ? <CircleAlert size={30} /> : <ShieldCheck size={30} />}
          </div>
          <span className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
            rejected || suspended ? "bg-rose-900/50 text-rose-200" : "bg-amber-900/50 text-amber-300"
          }`}>
            <StatusIcon size={13} />
            {rejected ? "Verification update" : suspended ? "Shop suspended" : "Verification pending"}
          </span>
          <h1 className="mt-3 text-2xl font-black tracking-tight">{title}</h1>
          <p className="mt-2 max-w-md text-sm leading-6 text-white/70">{description}</p>
        </div>

        <div className="my-6 border-t border-white/10" />

        <section aria-labelledby="application-details-heading">
          <h2 id="application-details-heading" className="text-sm font-bold">Application details</h2>
          <dl className="mt-3 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-white/60">Shop name</dt>
              <dd className="truncate text-right font-semibold">{shop.name || "Your shop"}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-white/60">Application ID</dt>
              <dd className="font-semibold">{applicationId}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-white/60">Status</dt>
              <dd>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                  rejected || suspended ? "bg-rose-900/50 text-rose-200" : "bg-amber-900/50 text-amber-300"
                }`}>
                  {statusLabel}
                </span>
              </dd>
            </div>
            {shop.createdAt && (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-white/60">Submitted</dt>
                <dd className="text-right font-medium">{new Date(shop.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</dd>
              </div>
            )}
          </dl>
          {shop.verificationReason && (
            <p className="mt-4 rounded-xl border border-rose-300/20 bg-rose-950/30 p-3 text-xs leading-5 text-rose-100">
              Review note: {shop.verificationReason}
            </p>
          )}
        </section>

        <div className="my-6 border-t border-white/10" />

        <section aria-labelledby="next-steps-heading">
          <h2 id="next-steps-heading" className="flex items-center gap-2 text-sm font-bold">
            <span className="text-emerald-400">●</span>
            What&apos;s next?
          </h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs leading-5 text-white/80">
            <li>Our team reviews your shop application.</li>
            <li>Check back here for the verification status.</li>
            <li>Your merchant tools will unlock after approval.</li>
          </ol>
        </section>

        <div className="mt-5 rounded-2xl bg-[#151815] p-4">
          <h2 className="text-xs font-bold">Need help?</h2>
          <p className="mt-1 text-[11px] leading-5 text-white/70">Contact GaliMart support if you have a question about your application.</p>
          <a href="mailto:support@galimart.com" className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300">
            <Mail size={14} /> Contact support
          </a>
        </div>

        <button
          type="button"
          onClick={refreshStatus}
          className="mt-4 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#173B25] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#245536]"
        >
          <RefreshCw size={15} /> Refresh status
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-4 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/5 hover:text-white"
        >
          <LogOut size={15} /> Log out
        </button>
        <p className="mt-3 text-center text-[10px] text-white/40">
          Your shop information stays saved while it is under review.
        </p>
      </section>
    </main>
  );
};

export default VerificationPending;
