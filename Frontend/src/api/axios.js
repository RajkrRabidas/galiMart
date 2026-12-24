import axios from "axios";
import {
  clearStoredRefreshToken,
  getStoredRefreshToken,
  isNativePlatform,
  storeRefreshToken,
} from "./tokenStorage";

const baseURL = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/$/, "");
const nativePlatform = isNativePlatform();
const platformHeaders = {
  "X-Requested-With": "XMLHttpRequest",
  ...(nativePlatform ? { "X-Client-Platform": "capacitor" } : {}),
};

const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: { "Content-Type": "application/json", ...platformHeaders },
});

const refreshApi = axios.create({
  baseURL,
  timeout: 10_000,
  withCredentials: true,
  headers: { "Content-Type": "application/json", ...platformHeaders },
});

let accessToken = null;
let refreshPromise = null;
let isLoggingOut = false;

export const getAccessToken = () => accessToken;

export const setAuthTokens = async (tokens = {}) => {
  if (tokens.accessToken) {
    accessToken = tokens.accessToken;
  }
  if (nativePlatform && tokens.refreshToken) {
    await storeRefreshToken(tokens.refreshToken);
  }
};

export const clearAuthTokens = async () => {
  accessToken = null;
  await clearStoredRefreshToken();
};

export const setLoggingOut = (value) => {
  isLoggingOut = value;
};

const performRefresh = async () => {
  const storedRefreshToken = await getStoredRefreshToken();
  const response = await refreshApi.post(
    "/auth/refresh",
    nativePlatform && storedRefreshToken ? { refreshToken: storedRefreshToken } : {},
  );
  const tokens = response.data?.tokens;
  if (!tokens?.accessToken) {
    throw new Error("The refresh response did not contain an access token.");
  }
  await setAuthTokens(tokens);
  return response.data;
};

export const refreshSession = () => {
  if (!refreshPromise) {
    const refreshWithLock = typeof navigator !== "undefined" && navigator.locks?.request
      ? navigator.locks.request("galimart-auth-refresh", performRefresh)
      : performRefresh();
    refreshPromise = refreshWithLock.finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

export const getValidAccessToken = async () => {
  if (accessToken) {
    try {
      const payload = JSON.parse(atob(accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      if (Number(payload.exp || 0) * 1000 > Date.now() + 30_000) {
        return accessToken;
      }
    } catch {
      accessToken = null;
    }
  }
  await refreshSession();
  return accessToken;
};

api.interceptors.request.use(
  (config) => {
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const url = originalRequest?.url || "";
    const skipRefresh = [
      "/auth/refresh",
      "/auth/refresh-token",
      "/auth/logout",
      "/auth/login",
      "/auth/register",
      "/auth/verify-login-otp",
      "/auth/verify-register-otp",
    ].some((path) => url.includes(path));

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      skipRefresh ||
      isLoggingOut ||
      (!accessToken && !localStorage.getItem("auth_user"))
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    try {
      await refreshSession();
      return api(originalRequest);
    } catch (refreshError) {
      if ([401, 403].includes(refreshError.response?.status)) {
        await clearAuthTokens();
        window.dispatchEvent(new Event("auth:session-expired"));
      }
      return Promise.reject(refreshError);
    }
  },
);

export default api;
