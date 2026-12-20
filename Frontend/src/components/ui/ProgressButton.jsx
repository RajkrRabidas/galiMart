import { LoaderCircle } from "lucide-react";

const ProgressButton = ({
  loading = false,
  children,
  loadingText = "Please wait...",
  className = "",
  disabled,
  type = "button",
  ...props
}) => {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`progress-button ${loading ? "is-progressing" : ""} ${className}`}
      {...props}
    >
      {loading ? (
        <>
          <LoaderCircle size={17} className="animate-spin" />
          <span>{loadingText}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
};

export default ProgressButton;
