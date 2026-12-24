import { Capacitor } from "@capacitor/core";
import { SecureStorage } from "@aparajita/capacitor-secure-storage";

const REFRESH_TOKEN_KEY = "refresh_token";
let secureStorageReady;

export const isNativePlatform = () => Capacitor.isNativePlatform();

const prepareSecureStorage = async () => {
  if (!secureStorageReady) {
    secureStorageReady = SecureStorage.setKeyPrefix("galimart_auth_");
  }
  await secureStorageReady;
};

export const getStoredRefreshToken = async () => {
  if (!isNativePlatform()) return null;
  await prepareSecureStorage();
  return SecureStorage.getItem(REFRESH_TOKEN_KEY);
};

export const storeRefreshToken = async (token) => {
  if (!isNativePlatform()) return;
  await prepareSecureStorage();
  await SecureStorage.setItem(REFRESH_TOKEN_KEY, token);
};

export const clearStoredRefreshToken = async () => {
  if (!isNativePlatform()) return;
  await prepareSecureStorage();
  await SecureStorage.removeItem(REFRESH_TOKEN_KEY);
};
