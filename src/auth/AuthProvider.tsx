import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useNavigate } from "react-router";

import { api, type Me, type Role } from "@/api";
import { UNAUTHORIZED_EVENT } from "@/api/http";

import { companyKey, hasSession, revokeAndClear } from "./session";

type AuthState = {
  me: Me | null;
  loading: boolean;
  error: Error | null;
  role: Role | null;
  isAdmin: boolean; // owner/admin
  isStaff: boolean; // staff trở lên
  isWorker: boolean;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const loggedIn = hasSession();

  const me = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const data = await api.me.get();
      // Company key do server cấp → mọi request sau gửi X-Company-Key
      if (data.company?.api_key) companyKey.set(data.company.api_key);
      return data;
    },
    enabled: loggedIn,
    staleTime: 5 * 60_000,
  });

  const logout = useCallback(async () => {
    await revokeAndClear();
    qc.clear();
    navigate("/login", { replace: true });
  }, [qc, navigate]);

  useEffect(() => {
    const onUnauthorized = () => void logout();
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [logout]);

  const value = useMemo<AuthState>(() => {
    const role = (me.data?.role || null) as Role | null;
    return {
      me: me.data ?? null,
      loading: loggedIn && me.isLoading,
      error: (me.error as Error) ?? null,
      role,
      isAdmin: role === "owner" || role === "admin",
      isStaff: role === "owner" || role === "admin" || role === "staff",
      isWorker: role === "worker",
      logout,
    };
  }, [me.data, me.isLoading, me.error, loggedIn, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth phải nằm trong AuthProvider");
  return ctx;
}
