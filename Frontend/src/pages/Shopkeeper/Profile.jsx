import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  CircleAlert,
  Clock3,
  ExternalLink,
  LogOut,
  MapPin,
  Package,
  Pencil,
  Phone,
  Power,
  Store,
  WalletCards,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../../api/axios";
import { getMenuItems } from "../../api/menuApi";
import BottomNavbar from "../../components/Shopkeeper/BottomNavbar";
import PayoutDetailsForm from "../../components/PayoutDetailsForm";
import SellerPayoutPanel from "../../components/Shopkeeper/SellerPayoutPanel";
import { SHOP_CATEGORIES } from "../../constants/shopCategories";
import { useAuth } from "../../context/AuthContext";
import { updateShopStatus } from "../../api/shopApi";

const getShopStatus = (status) => {
  if (status === "approved") {
    return {
      label: "Approved",
      className: "bg-emerald-100 text-emerald-800",
      Icon: BadgeCheck,
    };
  }

  if (status === "rejected" || status === "suspended") {
    return {
      label: status === "suspended" ? "Suspended" : "Rejected",
      className: "bg-red-100 text-red-800",
      Icon: CircleAlert,
    };
  }

  return {
    label: "Pending review",
    className: "bg-amber-100 text-amber-800",
    Icon: Clock3,
  };
};

const Profile = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [shop, setShop] = useState(null);
  const [productCount, setProductCount] = useState(null);
  const [payout, setPayout] = useState(null);
  const [loading, setLoading] = useState(true);
  const [shopError, setShopError] = useState(false);
  const [payoutError, setPayoutError] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      try {
        const { data } = await api.get("/shops/my-shop");
        const shopData = data?.shop ?? data ?? null;

        if (!active) return;
        setShop(shopData);

        if (!shopData?._id) {
          localStorage.removeItem("shopId");
          return;
        }

        localStorage.setItem("shopId", shopData._id);

        const [menuResult, payoutResult] = await Promise.allSettled([
          getMenuItems(shopData._id),
          api.get("/shops/my-balance"),
        ]);

        if (!active) return;

        if (menuResult.status === "fulfilled") {
          const menuData = menuResult.value;
          const products = menuData?.menuItems ?? menuData?.items ?? [];
          setProductCount(Array.isArray(products) ? products.length : 0);
        } else {
          console.error("Failed to load seller products:", menuResult.reason);
        }

        if (payoutResult.status === "fulfilled") {
          setPayout(payoutResult.value.data);
        } else {
          setPayoutError(true);
          console.error("Failed to load seller payout details:", payoutResult.reason);
        }
      } catch (error) {
        if (error.response?.status !== 404) {
          setShopError(true);
          console.error("Failed to load seller profile:", error);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const handleToggleOpenStatus = async () => {
    if (!shop?._id || shop.status !== "approved") {
      toast.error("Your shop must be approved before it can be opened.");
      return;
    }

    const nextStatus = !shop.isOpen;
    setUpdatingStatus(true);
    try {
      const data = await updateShopStatus(shop._id, nextStatus);
      const updatedShop = data?.data ?? data?.shop ?? data;
      setShop((current) => ({
        ...current,
        ...(updatedShop?._id ? updatedShop : {}),
        isOpen: updatedShop?.isOpen ?? nextStatus,
      }));
      toast.success(`Shop is now ${nextStatus ? "Open" : "Closed"}`);
    } catch (error) {
      console.error("Failed to update shop status:", error);
      toast.error(error.response?.data?.message || "Unable to update shop status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error("Failed to log out:", error);
    } finally {
      localStorage.removeItem("role");
      localStorage.removeItem("shopOwner");
      localStorage.removeItem("shopId");
      navigate("/login");
    }
  };

  const refreshPayout = async () => {
    const response = await api.get("/shops/my-balance");
    setPayout(response.data);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-slate-100 pb-24">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
          <div className="animate-pulse rounded-3xl bg-white p-8 shadow-sm">
            <div className="mx-auto h-24 w-24 rounded-full bg-slate-200" />
            <div className="mx-auto mt-5 h-7 w-48 rounded bg-slate-200" />
            <div className="mt-8 h-24 rounded-2xl bg-slate-100" />
            <div className="mt-4 h-24 rounded-2xl bg-slate-100" />
          </div>
        </div>
        <BottomNavbar />
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-slate-100 pb-24">
        <main className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
          <div className="rounded-3xl bg-white p-8 shadow-sm">
            <Store className="mx-auto h-12 w-12 text-emerald-600" />
            <h1 className="mt-4 text-2xl font-bold text-slate-900">
              {shopError ? "Unable to load your shop" : "Set up your shop"}
            </h1>
            <p className="mt-2 text-slate-600">
              {shopError
                ? "Please try again in a moment."
                : "Create your shop profile to start managing products and orders."}
            </p>
            {shopError ? (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700"
              >
                Retry
              </button>
            ) : (
              <Link
                to="/seller/create-shop"
                className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700"
              >
                Create shop
              </Link>
            )}
          </div>
        </main>
        <BottomNavbar />
      </div>
    );
  }

  const verification = getShopStatus(shop.status);
  const VerificationIcon = verification.Icon;
  const shopType = SHOP_CATEGORIES[shop.shopType]?.name || shop.shopType || "Shop";
  const payoutStatus = payoutError
    ? "Unavailable"
    : !payout
      ? "Loading"
      : payout.payoutDetails
        ? "Details saved"
        : payout.payoutEligible
          ? "Add payout details"
          : "Available after first completed order";

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-slate-100 pb-24">
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        <section className="rounded-3xl bg-white p-5 shadow-lg sm:p-8">
          <div className="flex flex-col items-center text-center">
            <img
              src={shop.image || "https://picsum.photos/200"}
              alt={`${shop.name || "Shop"} profile`}
              className="h-28 w-28 rounded-full object-cover ring-4 ring-emerald-50 sm:h-32 sm:w-32"
            />
            <h1 className="mt-5 text-3xl font-bold text-slate-900">
              {shop.name || "My Shop"}
            </h1>
            <p className="mt-1 text-slate-500">{shopType}</p>
            <span className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${verification.className}`}>
              <VerificationIcon size={16} />
              {verification.label}
            </span>
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Power size={17} className={shop.isOpen ? "text-emerald-600" : "text-slate-500"} />
                Shop status
              </p>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className={`font-semibold ${shop.isOpen ? "text-emerald-700" : "text-slate-600"}`}>
                  {shop.isOpen ? "Open" : "Closed"}
                </span>
                <button
                  type="button"
                  onClick={handleToggleOpenStatus}
                  disabled={updatingStatus || shop.status !== "approved"}
                  title={shop.status !== "approved" ? "Shop must be approved first" : undefined}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {updatingStatus ? "Updating…" : shop.isOpen ? "Close shop" : "Open shop"}
                </button>
              </div>
              {shop.status !== "approved" && (
                <p className="mt-2 text-xs text-slate-500">Opening is available after approval.</p>
              )}
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Package size={17} className="text-emerald-600" />
                Products
              </p>
              <p className="mt-2 font-semibold text-slate-700">
                {productCount === null ? "Unavailable" : productCount}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Phone size={17} className="text-emerald-600" />
                Phone
              </p>
              <p className="mt-2 text-slate-700">{shop.phone || "Not provided"}</p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <WalletCards size={17} className="text-emerald-600" />
                Payout account
              </p>
              <p className="mt-2 text-slate-700">{payoutStatus}</p>
              {payout?.payoutDetails && (
                <p className="mt-1 text-xs text-slate-500">
                  {payout.payoutDetails.method === "upi"
                    ? `UPI · ${payout.payoutDetails.upiIdMasked}`
                    : `Bank · ending ${payout.payoutDetails.accountLast4}`}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 rounded-2xl bg-slate-50 p-4">
            <p className="flex items-center gap-2 font-semibold text-slate-900">
              <MapPin size={18} className="shrink-0 text-emerald-600" />
              Address
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {shop.autoLocation?.formattedAddress || shop.address || "Address not provided"}
            </p>
          </div>

          {shop.description && (
            <div className="mt-4 rounded-2xl bg-slate-50 p-4">
              <h2 className="font-semibold text-slate-900">About the shop</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{shop.description}</p>
            </div>
          )}

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <Link
              to="/seller/dashboard"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Pencil size={17} />
              Edit shop
            </Link>
            <Link
              to="/seller/products"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Package size={17} />
              Manage products
            </Link>
            <Link
              to={`/shop/${shop._id}`}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink size={17} />
              View store
            </Link>
          </div>
        </section>

        {payout?.payoutEligible || payout?.payoutDetails ? (
          <div className="mt-6">
            <PayoutDetailsForm
              title="Seller"
              eligible={payout.payoutEligible || Boolean(payout.payoutDetails)}
              details={payout.payoutDetails}
              endpoint="/shops/payout-details"
              onSaved={(details) => setPayout((current) => ({ ...current, payoutDetails: details }))}
            />
          </div>
        ) : (
          <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 font-bold text-slate-900">
              <WalletCards size={19} className="text-emerald-600" />
              Payout details
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {payoutError
                ? "Payout account status could not be loaded. Please refresh the page to try again."
                : "Add your bank or UPI details after your first completed order. Your payout details stay masked and encrypted."}
            </p>
          </section>
        )}

        {!payoutError && payout && <SellerPayoutPanel payout={payout} onRefresh={refreshPayout} />}

        <button
          type="button"
          onClick={handleLogout}
          className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-500 px-4 py-3 font-semibold text-white hover:bg-red-600"
        >
          <LogOut size={18} />
          Logout
        </button>
      </main>

      <BottomNavbar />
    </div>
  );
};

export default Profile;
