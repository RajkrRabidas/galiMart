import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { useShops } from "../../context/ShopContext";
import OTPInput from "../../components/OTPInput/OTPInput";
import { ArrowLeft, ArrowRight, LoaderCircle, Phone } from "lucide-react";
import {
  resendOtp,
  verifyOtp,
  verifyLoginOtp,
} from "../../api/authApi";
import { useAuth } from "../../context/AuthContext";
import AuthLayout from "./AuthLayout";
import "./Auth.css";

const VerifyOtp = () => {
  const location = useLocation();

  const phone = location.state?.phone || "";

  const [otp, setOtp] = useState([
    "",
    "",
    "",
    "",
    "",
    "",
  ]);
  const navigate = useNavigate();
  const { getMyShop } = useShops();
  const { setUser } = useAuth();

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [timer, setTimer] = useState(30);

  useEffect(() => {
    if (timer === 0) return;

    const interval = setInterval(() => {
      setTimer((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [timer]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const otpValue = otp.join("");

    if (otpValue.length !== 6) {
      setError("Please enter all 6 digits.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = location.state?.isLogin
        ? await verifyLoginOtp({ phone, otp: otpValue })
        : await verifyOtp({ phone, otp: otpValue });

      if (response.user) {
        setUser(response.user);
      }

      if (response.tokens?.accessToken) {
        localStorage.setItem("token", response.tokens.accessToken);
      }

      const role = response.user?.role;
      if (role === "admin") {
        navigate("/admin/dashboard");
      } else if (role === "seller") {
        const shop = await getMyShop();
        navigate(shop ? "/seller/dashboard" : "/seller/create-shop");
      } else if (role === "service_provider") {
        navigate("/service/dashboard");
      } else if (role === "rider" || role === "delivery") {
        navigate("/delivery/dashboard");
      } else {
        navigate("/home");
      }
    } catch (error) {
      setError(error.response?.data?.message || error.message || "Invalid OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      setResending(true);
      setError("");
      await resendOtp({
        phone,
        purpose: location.state?.isLogin ? "login" : "register",
      });
      setTimer(30);
    } catch (error) {
      setError(error.response?.data?.message || "Unable to resend OTP right now.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      heading="Verify your number"
      description="Enter the six-digit code sent to your phone."
      footer={<button type="button" onClick={() => navigate(-1)}><ArrowLeft size={14} /> Change phone number</button>}
    >
      <form className="auth-otp-form" onSubmit={handleSubmit}>
        <p className="auth-otp-phone"><Phone size={16} /> +91 {phone}</p>
        <div className="auth-otp-fields">
          <OTPInput
            otp={otp}
            setOtp={(nextOtp) => {
              setOtp(nextOtp);
              setError("");
            }}
          />
        </div>
        {error && <p className="auth-form-error auth-otp-error" role="alert">{error}</p>}
        <button className="auth-submit auth-otp-submit" type="submit" disabled={loading}>
          {loading ? <><LoaderCircle className="auth-spinner" size={18} /> Verifying...</> : <>Verify and continue <ArrowRight size={18} /></>}
        </button>
        <div className="auth-resend">
          Didn't receive the code?
          <button type="button" onClick={handleResend} disabled={timer !== 0 || resending}>
            {resending ? "Sending code..." : timer === 0 ? "Resend code" : `Resend code in ${timer}s`}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
};

export default VerifyOtp;