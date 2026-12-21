import { registerUser } from "../../api/authApi";
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import toast from "react-hot-toast";
import { ArrowRight, LoaderCircle } from "lucide-react";
import AuthLayout from "./AuthLayout";
import { AuthInput, AuthRoleSelect } from "./AuthInput";
import { AUTH_ROLE_OPTIONS, getIndianPhoneError, sanitizeIndianPhone } from "./authConfig";
import "./Auth.css";

const Register = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("user");
  const [error, setError] = useState("");
  const [phoneError, setPhoneError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const validationError = getIndianPhoneError(phone);
    if (validationError) {
      setPhoneError(validationError);
      return;
    }

    setError("");
    setPhoneError("");
    try {
      setLoading(true);
      localStorage.setItem("role", role);
      if (role === "seller") {
        localStorage.setItem("shopOwner", `shop_${phone}`);
      }

      const response = await registerUser({ phone, role });
      if (response.message) toast.success(response.message);
      navigate("/verify-otp", { state: { phone } });
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      heading="Create Your Account"
      description="Join your local marketplace and discover nearby stores."
      footer={<>Already have an account? <Link to="/login">Login</Link></>}
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit}
        noValidate
      >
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
          disabled={loading}
          error={phoneError}
        />
        <AuthRoleSelect
          value={role}
          options={AUTH_ROLE_OPTIONS}
          onChange={(event) => {
            setRole(event.target.value);
            setError("");
          }}
          disabled={loading}
        />
        {error && <p className="auth-form-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={loading}>
          {loading ? <><LoaderCircle className="auth-spinner" size={18} /> Sending code...</> : <>Create Account / Continue <ArrowRight size={18} /></>}
        </button>
      </form>
    </AuthLayout>
  );
};

export default Register;