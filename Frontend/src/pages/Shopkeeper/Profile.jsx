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
  const [editingShop, setEditingShop] = useState(false);
  const [savingShop, setSavingShop] = useState(false);
  const [shopForm, setShopForm] = useState({
    name: "",
    description: "",
    formattedAddress: "",
  });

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

  const openShopEditor = () => {
    setShopForm({
      name: shop.name || "",
      description: shop.description || "",
      formattedAddress: shop.autoLocation?.formattedAddress || shop.address || "",
    });
    setEditingShop(true);
  };

  const saveShopDetails = async (event) => {
    event.preventDefault();
    if (!shopForm.name.trim()) {
      toast.error("Shop name cannot be empty.");
      return;
    }

    setSavingShop(true);
    try {
      const { data } = await api.put(`/shops/edit/${shop._id}`, {
        name: shopForm.name.trim(),
        description: shopForm.description.trim(),
        formattedAddress: shopForm.formattedAddress.trim(),
      });
      const updatedShop = data?.data ?? data?.shop ?? {};
      setShop((current) => ({
        ...current,
        ...updatedShop,
        name: updatedShop.name ?? shopForm.name.trim(),
        description: updatedShop.description ?? shopForm.description.trim(),
        autoLocation: updatedShop.autoLocation ?? {
          ...current.autoLocation,
          formattedAddress: shopForm.formattedAddress.trim(),
        },
      }));
      setEditingShop(false);
      toast.success(data?.message || "Shop details updated.");
    } catch (error) {
      console.error("Failed to update shop details:", error);
      toast.error(error.response?.data?.message || "Unable to update shop details.");
    } finally {
      setSavingShop(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-[#f8fbf8] to-slate-100 pb-32">
        <div className="mx-auto max-w-xl px-4 py-6 sm:px-6">
          <div className="animate-pulse rounded-3xl border border-[#EAE4D8] bg-white p-5 shadow-sm">
            <div className="mx-auto h-20 w-20 rounded-full bg-slate-200" />
            <div className="mx-auto mt-4 h-6 w-40 rounded bg-slate-200" />
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="h-20 rounded-2xl bg-slate-100" />
              <div className="h-20 rounded-2xl bg-slate-100" />
              <div className="h-20 rounded-2xl bg-slate-100" />
              <div className="h-20 rounded-2xl bg-slate-100" />
            </div>
          </div>
        </div>
        <BottomNavbar />
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-[#f8fbf8] to-slate-100 pb-32">
        <main className="mx-auto max-w-xl px-4 py-10 text-center sm:px-6">
          <div className="rounded-3xl border border-[#EAE4D8] bg-white p-7 shadow-sm">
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
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-[#f8fbf8] to-slate-100 pb-32">
      <main className="mx-auto max-w-xl px-4 py-5 sm:px-6 sm:py-7">
        <section className="rounded-3xl border border-[#EAE4D8] bg-white p-4 shadow-[0_8px_24px_rgba(23,59,37,0.08)] sm:p-5">
          <div className="flex flex-col items-center text-center">
            {shop.image ? (
              <img
                src={shop.image}
                alt={`${shop.name || "Shop"} profile`}
                className="h-20 w-20 rounded-full object-cover ring-4 ring-emerald-50 sm:h-22 sm:w-22"
              />
            ) : (
              <span className="grid h-20 w-20 place-items-center rounded-full bg-emerald-50 text-emerald-700 ring-4 ring-emerald-50">
                <Store size={32} />
              </span>
            )}
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {shop.name || "My Shop"}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">{shopType}</p>
            <span className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${verification.className}`}>
              <VerificationIcon size={13} />
              {verification.label}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Power size={14} className={shop.isOpen ? "text-emerald-600" : "text-slate-500"} />
                Shop status
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className={`text-xs font-semibold ${shop.isOpen ? "text-emerald-700" : "text-slate-600"}`}>
                  {shop.isOpen ? "Open" : "Closed"}
                </span>
                <button
                  type="button"
                  onClick={handleToggleOpenStatus}
                  disabled={updatingStatus || shop.status !== "approved"}
                  title={shop.status !== "approved" ? "Shop must be approved first" : undefined}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {updatingStatus ? "Updating…" : shop.isOpen ? "Close shop" : "Open shop"}
                </button>
              </div>
              {shop.status !== "approved" && (
                <p className="mt-2 text-[10px] text-slate-500">Opening is available after approval.</p>
              )}
            </div>

            <div className="rounded-xl bg-slate-50 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Package size={14} className="text-emerald-600" />
                Products
              </p>
              <p className="mt-2 text-xs font-semibold text-slate-700">
                {productCount === null ? "Unavailable" : productCount}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Phone size={14} className="text-emerald-600" />
                Phone
              </p>
              <p className="mt-2 break-all text-xs text-slate-700">{shop.phone || "Not provided"}</p>
            </div>

            <div className="rounded-xl bg-slate-50 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <WalletCards size={14} className="text-emerald-600" />
                Payout account
              </p>
              <p className="mt-2 text-xs text-slate-700">{payoutStatus}</p>
              {payout?.payoutDetails && (
                <p className="mt-1 text-[10px] text-slate-500">
                  {payout.payoutDetails.method === "upi"
                    ? `UPI · ${payout.payoutDetails.upiIdMasked}`
                    : `Bank · ending ${payout.payoutDetails.accountLast4}`}
                </p>
              )}
            </div>
          </div>

          <div className="mt-2 rounded-xl bg-slate-50 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <MapPin size={15} className="shrink-0 text-emerald-600" />
              Address
            </p>
            <p className="mt-1.5 text-[11px] leading-5 text-slate-600">
              {shop.autoLocation?.formattedAddress || shop.address || "Address not provided"}
            </p>
          </div>

          {shop.description && (
            <div className="mt-2 rounded-xl bg-slate-50 p-3">
              <h2 className="text-xs font-semibold text-slate-900">About the shop</h2>
              <p className="mt-1.5 text-[11px] leading-5 text-slate-600">{shop.description}</p>
            </div>
          )}

          {editingShop && (
            <form onSubmit={saveShopDetails} className="mt-3 space-y-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Edit shop details</h2>
                <p className="mt-1 text-[10px] leading-4 text-slate-500">
                  Shop category and verified identity can only be changed through the verification process.
                </p>
              </div>
              <label className="block text-xs font-semibold text-slate-700">
                Shop name
                <input
                  type="text"
                  value={shopForm.name}
                  onChange={(event) => setShopForm((current) => ({ ...current, name: event.target.value }))}
                  maxLength={100}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Description
                <textarea
                  value={shopForm.description}
                  onChange={(event) => setShopForm((current) => ({ ...current, description: event.target.value }))}
                  maxLength={1000}
                  rows={3}
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Shop address
                <textarea
                  value={shopForm.formattedAddress}
                  onChange={(event) => setShopForm((current) => ({ ...current, formattedAddress: event.target.value }))}
                  maxLength={500}
                  rows={2}
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={savingShop}
                  className="min-h-10 flex-1 rounded-lg bg-[#173B25] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#245536] disabled:cursor-wait disabled:opacity-60"
                >
                  {savingShop ? "Saving..." : "Save changes"}
                </button>
                <button
                  type="button"
                  disabled={savingShop}
                  onClick={() => setEditingShop(false)}
                  className="min-h-10 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={editingShop ? () => setEditingShop(false) : openShopEditor}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Pencil size={17} />
              {editingShop ? "Close editor" : "Edit shop"}
            </button>
            <Link
              to="/seller/products"
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Package size={17} />
              Manage products
            </Link>
            <Link
              to={`/shop/${shop._id}`}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink size={17} />
              View store
            </Link>
          </div>
        </section>

        {payout?.payoutEligible || payout?.payoutDetails ? (
          <div className="mt-3">
            <PayoutDetailsForm
              title="Seller"
              eligible={payout.payoutEligible || Boolean(payout.payoutDetails)}
              details={payout.payoutDetails}
              endpoint="/shops/payout-details"
              onSaved={(details) => setPayout((current) => ({ ...current, payoutDetails: details }))}
            />
          </div>
        ) : (
          <section className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <WalletCards size={17} className="text-emerald-600" />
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
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-600"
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
