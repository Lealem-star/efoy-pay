import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { adminService } from "../services/adminService";
import {
  clearStoredSession,
  getStoredTokens,
  getStoredUserJson,
  isTokenExpired,
  refreshAccessToken,
  registerUnauthorizedHandler,
  setStoredTokens,
  setStoredUserJson,
} from "../services/apiClient";
import type { AuthUser } from "../types/admin";

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  login: (identifier: string, secret: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

let bootstrapInFlight: Promise<AuthUser | null> | null = null;

function readInitialUser(): AuthUser | null {
  const { accessToken } = getStoredTokens();
  const raw = getStoredUserJson();
  if (!accessToken || !raw) return null;
  try {
    const parsed = JSON.parse(raw) as AuthUser;
    if (parsed.role !== "SUPER_ADMIN") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(readInitialUser);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(() => {
    const { accessToken } = getStoredTokens();
    return Boolean(accessToken);
  });

  const handleSessionInvalid = useCallback(() => {
    clearStoredSession();
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(handleSessionInvalid);
  }, [handleSessionInvalid]);

  const refreshProfile = useCallback(async () => {
    const me = await adminService.me();
    if (me.role !== "SUPER_ADMIN") {
      try {
        await adminService.logout();
      } catch {
        // Ignore logout failure when clearing unauthorized role
      }
      handleSessionInvalid();
      throw new Error("Access denied: SUPER_ADMIN role is required.");
    }
    setStoredUserJson(JSON.stringify(me));
    setUser(me);
  }, [handleSessionInvalid]);

  useEffect(() => {
    const { accessToken, refreshToken } = getStoredTokens();
    if (!accessToken) {
      setIsBootstrapping(false);
      return;
    }

    if (!bootstrapInFlight) {
      bootstrapInFlight = (async (): Promise<AuthUser | null> => {
        if (isTokenExpired(accessToken)) {
          if (!refreshToken) return null;
          const next = await refreshAccessToken();
          if (!next) return null;
        }
        const me = await adminService.me();
        if (me.role !== "SUPER_ADMIN") return null;
        setStoredUserJson(JSON.stringify(me));
        return me;
      })().finally(() => {
        bootstrapInFlight = null;
      });
    }

    bootstrapInFlight
      .then((me) => {
        if (me) {
          setUser(me);
        } else {
          handleSessionInvalid();
        }
      })
      .catch(() => {
        handleSessionInvalid();
      })
      .finally(() => {
        setIsBootstrapping(false);
      });
  }, [handleSessionInvalid]);

  const login = useCallback(
    async (identifier: string, secret: string) => {
      const result = await adminService.login(identifier, secret);
      if (result.user.role !== "SUPER_ADMIN") {
        clearStoredSession();
        throw new Error("This portal is restricted to Enqopa Super Administrators.");
      }
      setStoredTokens(result.accessToken, result.refreshToken);
      setStoredUserJson(JSON.stringify(result.user));
      setUser(result.user);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await adminService.logout();
    } catch {
      // Clear local session regardless of network outcome
    } finally {
      handleSessionInvalid();
    }
  }, [handleSessionInvalid]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user && user.role === "SUPER_ADMIN"),
      isBootstrapping,
      login,
      logout,
      refreshProfile,
    }),
    [user, isBootstrapping, login, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
