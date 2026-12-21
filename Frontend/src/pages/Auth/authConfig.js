export const AUTH_ROLE_OPTIONS = [
  { value: "user", label: "Customer" },
  { value: "seller", label: "Shopkeeper" },
  { value: "rider", label: "Delivery Partner" },
  { value: "service_provider", label: "Service Provider" },
];

export const sanitizeIndianPhone = (value) => {
  let digits = value.replace(/\D/g, "");

  if (digits.startsWith("91") && digits.length > 10) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0") && digits.length > 10) {
    digits = digits.slice(1);
  }

  return digits.slice(0, 10);
};

export const getIndianPhoneError = (phone) => {
  if (!phone) return "Phone number is required.";
  if (!/^[6-9]\d{9}$/.test(phone)) return "Enter a valid 10-digit Indian mobile number.";
  return "";
};
