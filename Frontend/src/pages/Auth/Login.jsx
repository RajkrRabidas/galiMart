import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { loginUser } from "../../api/authApi";
import AuthLayout from "./AuthLayout";
import { AuthInput } from "./AuthInput";
import { getIndianPhoneError, sanitizeIndianPhone } from "./authConfig";
import "./Auth.css";

const Login = () => {
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoggingIn) return;

    const validationError = getIndianPhoneError(phone);
    if (validationError) {
      setPhoneError(validationError);
      return;
    }

    try {
      setIsLoggingIn(true);
      setError("");
      setPhoneError("");

      await loginUser({ phone });

      navigate("/verify-otp", {
        state: { phone, isLogin: true },
      });
    } catch (error) {
      const message = error.response?.data?.message || "Failed to send OTP";
      setError(message);
      toast.error(message);
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <AuthLayout
      heading="Welcome Back"
      description="Login to explore and shop from your neighbourhood."
      footer={<>Don't have an account? <Link to="/">Register</Link></>}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <AuthInput
          id="phone"
          label="Phone number"
          value={phone}
          onChange={(event) => {
            setPhone(sanitizeIndianPhone(event.target.value));
            setPhoneError("");
            setError("");
          }}
          placeholder="Enter your 10-digit number"
          prefix="+91"
          maxLength={10}
          disabled={isLoggingIn}
          error={phoneError}
        />
        {error && <p className="auth-form-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={isLoggingIn}>
          {isLoggingIn ? <><LoaderCircle className="auth-spinner" size={18} /> Sending code...</> : <>Login to GaliMart <ArrowRight size={18} /></>}
        </button>
      </form>
    </AuthLayout>
  );
};

export default Login;