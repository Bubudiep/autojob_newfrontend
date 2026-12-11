import { lazy, Suspense, type ReactNode } from "react";
import { Route, Routes } from "react-router";

import { APP_REGISTRY } from "@/apps/registry";
import { RequireApp } from "@/apps/RequireApp";
import { RequireAuth } from "@/auth/guards";
import { AppShell } from "@/components/layout/AppShell";
import { Spinner } from "@/components/ui";
import { FullPageSpinner } from "@/components/ui/Spinner";
import LoginPage from "@/pages/LoginPage";
import NotFoundPage from "@/pages/NotFoundPage";

const ForceChangePassword = lazy(() => import("@/features/account/ForceChangePasswordPage"));
const AdminMode = lazy(() => import("@/features/account/AdminModePage"));

/** Route của từng app sinh từ registry; app tắt / không đủ quyền → RequireApp chặn. */
const APP_ROUTES = Object.entries(APP_REGISTRY).flatMap(([key, def]) =>
  [{ path: def.path, page: def.page }, ...(def.children ?? [])].map((r) => ({ key, ...r })),
);

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/quan-tri-nen-tang" element={<Suspense fallback={<FullPageSpinner />}><AdminMode /></Suspense>} />
      <Route
        path="/doi-mat-khau"
        element={<RequireAuth><Suspense fallback={<FullPageSpinner />}><ForceChangePassword /></Suspense></RequireAuth>}
      />
      <Route element={<RequireAuth><AppShell /></RequireAuth>}>
        {APP_ROUTES.map(({ key, path, page: Page }) => {
          const element = <RequireApp appKey={key}><Lazy><Page /></Lazy></RequireApp>;
          return path === "/" ? <Route key={key} index element={element} /> : <Route key={path} path={path.slice(1)} element={element} />;
        })}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<Spinner className="m-8" />}>{children}</Suspense>;
}
