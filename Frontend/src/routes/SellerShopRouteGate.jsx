import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useShops } from "../context/ShopContext";

const SellerShopRouteGate = ({ children, mode = "approved", allowNonSeller = false }) => {
  const { user } = useAuth();
  const { getMyShop } = useShops();
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (allowNonSeller && user?.role !== "seller") return undefined;

    let active = true;
    getMyShop()
      .then((result) => {
        if (active) setShop(result);
      })
      .catch((loadError) => {
        if (active) {
          console.error("Unable to check seller shop verification:", loadError);
          setError(loadError.response?.data?.message || "Unable to check your shop verification status.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [allowNonSeller, attempt, getMyShop, user?.role]);

  if (allowNonSeller && user?.role !== "seller") return children;

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f4f7f4] px-4 text-sm font-medium text-[#173B25]">
        Checking shop verification...
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f4f7f4] px-4">
        <div className="w-full max-w-sm rounded-2xl border border-[#EAE4D8] bg-white p-6 text-center shadow-sm">
          <p className="text-sm font-semibold text-[#26352A]">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError("");
              setLoading(true);
              setAttempt((current) => current + 1);
            }}
            className="mt-4 rounded-lg bg-[#173B25] px-4 py-2 text-sm font-semibold text-white hover:bg-[#245536]"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (mode === "create") {
    if (!shop) return children;
    return <Navigate to={shop.isVerified && shop.status === "approved" ? "/seller/dashboard" : "/seller/verification"} replace />;
  }

  if (!shop) return <Navigate to="/seller/create-shop" replace />;
  if (shop.isVerified && shop.status === "approved") return children;
  return <Navigate to="/seller/verification" replace />;
};

export default SellerShopRouteGate;
