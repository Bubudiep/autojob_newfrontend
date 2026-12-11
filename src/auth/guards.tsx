import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

import type { Role } from "@/api";
import { FullPageSpinner } from "@/components/ui/Spinner";

import { useAuth } from "./AuthProvider";
import { hasSession } from "./session";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { me, loading, error } = useAuth();
  const location = useLocation();

  if (!hasSession()) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (loading) return <FullPageSpinner />;
  if (error || !me) return <Navigate to="/login" replace />;
  if (!me.company) return <Navigate to="/login?error=no-company" replace />;
  if (me.must_change_password && location.pathname !== "/doi-mat-khau") return <Navigate to="/doi-mat-khau" replace />;
  return children;
}

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { role } = useAuth();
  if (!role || !roles.includes(role)) return <Navigate to="/" replace />;
  return children;
}
