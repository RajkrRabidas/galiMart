import { ChevronDown, Phone } from "lucide-react";

export const AuthInput = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  error,
  icon: Icon = Phone,
  prefix,
  maxLength,
  disabled = false,
}) => (
  <div className="auth-field">
    <label className="auth-label" htmlFor={id}>{label}</label>
    <div className={`auth-control${error ? " has-error" : ""}`}>
      {prefix ? (
        <span className="auth-phone-prefix" aria-hidden="true">
          <span className="auth-flag">IN</span>
          <span>{prefix}</span>
          <span className="auth-prefix-divider" />
        </span>
      ) : (
        <Icon className="auth-control-icon" size={19} aria-hidden="true" />
      )}
      <input
        id={id}
        name={id}
        type={prefix ? "tel" : "text"}
        inputMode={prefix ? "numeric" : undefined}
        autoComplete={prefix ? "tel-national" : undefined}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
    </div>
    {error && <p className="auth-field-error" id={`${id}-error`} role="alert">{error}</p>}
  </div>
);

export const AuthRoleSelect = ({ id = "role", value, onChange, options, disabled = false }) => (
  <div className="auth-field">
    <label className="auth-label" htmlFor={id}>Select role</label>
    <div className="auth-control auth-select-control">
      <span className="auth-select-initial" aria-hidden="true">
        {options.find((option) => option.value === value)?.label?.slice(0, 1) || "G"}
      </span>
      <select id={id} name={id} value={value} onChange={onChange} disabled={disabled}>
        {options.map((option) => (
          <option value={option.value} key={option.value}>{option.label}</option>
        ))}
      </select>
      <ChevronDown className="auth-select-chevron" size={18} aria-hidden="true" />
    </div>
  </div>
);
