const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  "https://localhost",
  "capacitor://localhost",
  "https://api.galimart.co.in",
  "https://galimart.up.railway.app",
  "https://galimart-production.up.railway.app",
  "https://galimart.co.in",
  "https://www.galimart.co.in",
  "https://galimart.vercel.app",
  "https://www.galimart.vercel.app",
];

const isAllowedOrigin = (origin) =>
  allowedOrigins.includes((origin || "").replace(/\/+$/, ""));

module.exports = { allowedOrigins, isAllowedOrigin };
