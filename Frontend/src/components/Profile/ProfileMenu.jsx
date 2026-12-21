import { useEffect, useRef, useState } from "react";
import {
  Bell,
  CircleHelp,
  Heart,
  LogOut,
  MapPin,
  Settings,
  ShoppingBag,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import MenuItem from "./MenuItem";

const ProfileMenu = ({ addressCount, unreadCount }) => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const cancelButtonRef = useRef(null);

  useEffect(() => {
    if (!confirmLogoutOpen) return undefined;
    const previousFocus = document.activeElement;
    cancelButtonRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isLoggingOut) setConfirmLogoutOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [confirmLogoutOpen, isLoggingOut]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      toast.success("Logged out successfully.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to contact the server. Your session has been cleared.");
    } finally {
      setConfirmLogoutOpen(false);
      setIsLoggingOut(false);
      navigate("/login", { replace: true });
    }
  };

  return (
    <>
      <section aria-labelledby="account-menu-heading">
        <div className="mb-2 px-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#778276]">Your account</p>
          <h2 id="account-menu-heading" className="mt-1 text-lg font-bold text-[#173B25]">Manage your marketplace activity</h2>
        </div>
        <div className="rounded-[24px] border border-[#EAE4D8] bg-white p-2 shadow-[0_8px_24px_rgba(23,59,37,0.045)] sm:p-3">
          <MenuItem
            icon={MapPin}
            title="Saved addresses"
            subtitle="Manage delivery addresses"
            badge={addressCount}
            onClick={() => navigate("/addresses")}
          />
          <MenuItem
            icon={ShoppingBag}
            title="My orders"
            subtitle="Track all your orders"
            onClick={() => navigate("/orders")}
          />
          <MenuItem
            icon={Heart}
            title="Wishlist"
            subtitle="Your favourite saved products"
            onClick={() => toast("Wishlist isn't available in your account yet.")}
          />
          <MenuItem
            icon={Bell}
            title="Notifications"
            subtitle="Offers and order updates"
            badge={unreadCount > 0 ? (unreadCount > 99 ? "99+" : unreadCount) : null}
            onClick={() => navigate("/notifications")}
          />
        </div>
      </section>

      <section aria-labelledby="support-menu-heading">
        <div className="mb-2 px-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#778276]">Preferences & support</p>
          <h2 id="support-menu-heading" className="mt-1 text-lg font-bold text-[#173B25]">Here when you need us</h2>
        </div>
        <div className="rounded-[24px] border border-[#EAE4D8] bg-white p-2 shadow-[0_8px_24px_rgba(23,59,37,0.045)] sm:p-3">
          <MenuItem
            icon={Settings}
            title="Settings"
            subtitle="Manage your app preferences"
            onClick={() => navigate("/settings")}
          />
          <MenuItem
            icon={CircleHelp}
            title="Help & support"
            subtitle="FAQs and contact us"
            onClick={() => navigate("/help")}
          />
        </div>
      </section>

      <section aria-label="Sign out" className="rounded-[24px] border border-[#F2E0DB] bg-white p-2 shadow-[0_8px_24px_rgba(23,59,37,0.035)] sm:p-3">
        <MenuItem
          icon={LogOut}
          title="Log out"
          subtitle="Sign out from your account"
          tone="danger"
          onClick={() => setConfirmLogoutOpen(true)}
        />
      </section>

      {confirmLogoutOpen && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#102317]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-heading"
            className="w-full max-w-md rounded-t-[28px] border border-[#EAE4D8] bg-[#FFFDF8] p-5 shadow-2xl sm:rounded-[28px] sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B42318]">GaliMart account</p>
                <h2 id="logout-heading" className="mt-1 text-xl font-black text-[#26352A]">Log out?</h2>
              </div>
              <button
                type="button"
                onClick={() => setConfirmLogoutOpen(false)}
                disabled={isLoggingOut}
                aria-label="Close logout confirmation"
                className="grid h-10 w-10 place-items-center rounded-full text-[#778276] transition hover:bg-[#F0ECE3] disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>
            <p className="mt-3 text-sm leading-6 text-[#778276]">Are you sure you want to log out of your account?</p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                ref={cancelButtonRef}
                type="button"
                onClick={() => setConfirmLogoutOpen(false)}
                disabled={isLoggingOut}
                className="min-h-12 rounded-xl border border-[#EAE4D8] px-5 text-sm font-bold text-[#59665B] transition hover:bg-[#F8F5EE] focus-visible:outline-2 focus-visible:outline-[#009B70] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#B42318] px-6 text-sm font-bold text-white transition hover:bg-[#971B13] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318] disabled:cursor-wait disabled:opacity-70"
              >
                {isLoggingOut ? "Logging out…" : "Yes, log out"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
};

export default ProfileMenu;
