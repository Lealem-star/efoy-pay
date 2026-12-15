import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

const ACCESS_KEY = "efoy_admin_access_token";
const REFRESH_KEY = "efoy_admin_refresh_token";
const USER_KEY = "efoy_admin_user";

export const apiBaseURL =
  import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:4000/api/v1";

export const apiClient = axios.create({
  baseURL: apiBaseURL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

export function getStoredTokens() {
  return {
    accessToken: localStorage.getItem(ACCESS_KEY),
    refreshToken: localStorage.getItem(REFRESH_KEY),
  };
}

export function setStoredTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(ACCESS_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearStoredSession() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUserJson(): string | null {
  return localStorage.getItem(USER_KEY);
}

export function setStoredUserJson(json: string) {
  localStorage.setItem(USER_KEY, json);
}

export function isTokenExpired(token: string, bufferMs = 15_000): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return true;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(base64);
    const payload = JSON.parse(json) as { exp?: number };
    if (typeof payload.exp !== "number") return true;
    return payload.exp * 1000 <= Date.now() + bufferMs;
  } catch {
    return true;
  }
}

let inFlightRefresh: Promise<string | null> | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function registerUnauthorizedHandler(cb: () => void) {
  onUnauthorizedCallback = cb;
}

export async function refreshAccessToken(): Promise<string | null> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }
  inFlightRefresh = (async () => {
    const { refreshToken } = getStoredTokens();
    if (!refreshToken) return null;

    try {
      const res = await axios.post(`${apiBaseURL}/auth/refresh`, { refreshToken }, { timeout: 15000 });
      const data = res.data?.data as
        | { accessToken: string; refreshToken: string }
        | undefined;
      if (!data?.accessToken || !data?.refreshToken) {
        return null;
      }
      setStoredTokens(data.accessToken, data.refreshToken);
      return data.accessToken;
    } catch {
      return null;
    }
  })().finally(() => {
    inFlightRefresh = null;
  });

  return inFlightRefresh;
}

apiClient.interceptors.request.use((config) => {
  const { accessToken } = getStoredTokens();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes("/auth/login") &&
      !original.url?.includes("/auth/refresh")
    ) {
      original._retry = true;
      if (!inFlightRefresh) {
        inFlightRefresh = refreshAccessToken().finally(() => {
          inFlightRefresh = null;
        });
      }
      const nextToken = await inFlightRefresh;
      if (nextToken) {
        original.headers.Authorization = `Bearer ${nextToken}`;
        return apiClient(original);
      }
      clearStoredSession();
      onUnauthorizedCallback?.();
    }
    return Promise.reject(error);
  }
);
