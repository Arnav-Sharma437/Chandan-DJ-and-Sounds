import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { apiRequest, getAuthToken, setAuthToken } from "@/lib/api";
import type { DbEmployee } from "@/types/employee";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  app_role: "admin" | "employee";
}

interface MeResponse {
  user: AuthUser;
  employee: DbEmployee | null;
  current_rules_version: number;
  has_accepted_latest_rules: boolean;
  unread_notification_count: number;
}

interface AuthContextValue {
  user: AuthUser | null;
  employee: DbEmployee | null;
  currentRulesVersion: number;
  hasAcceptedLatestRules: boolean;
  unreadNotificationCount: number;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  employee: null,
  currentRulesVersion: 1,
  hasAcceptedLatestRules: false,
  unreadNotificationCount: 0,
  loading: true,
  refreshAuth: async () => {},
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [employee, setEmployee] = useState<DbEmployee | null>(null);
  const [currentRulesVersion, setCurrentRulesVersion] = useState(1);
  const [hasAcceptedLatestRules, setHasAcceptedLatestRules] = useState(false);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setEmployee(null);
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest<MeResponse>("/api/auth/me");
      setUser(data.user);
      setEmployee(data.employee);
      setCurrentRulesVersion(data.current_rules_version);
      setHasAcceptedLatestRules(data.has_accepted_latest_rules);
      setUnreadNotificationCount(data.unread_notification_count);
    } catch {
      setAuthToken(null);
      setUser(null);
      setEmployee(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    } finally {
      setAuthToken(null);
      setUser(null);
      setEmployee(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        employee,
        currentRulesVersion,
        hasAcceptedLatestRules,
        unreadNotificationCount,
        loading,
        refreshAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
