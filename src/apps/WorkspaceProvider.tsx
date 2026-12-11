import { useQuery } from "@tanstack/react-query";
import { useContext, useEffect, useMemo, type ReactNode } from "react";

import { api } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { applyTheme } from "@/theme/applyTheme";

import { appIcon } from "./icons";
import { APP_REGISTRY } from "./registry";
import { EMPTY_WORKSPACE, WorkspaceContext, type NavApp, type NavGroup, type WorkspaceState } from "./workspaceContext";

export type { NavApp, NavGroup, WorkspaceState } from "./workspaceContext";

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  const q = useQuery({
    queryKey: [api.workspace.key, me?.company?.code],
    queryFn: api.workspace.get,
    enabled: !!me?.company,
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (q.data) applyTheme(q.data.theme);
  }, [q.data]);

  const value = useMemo<WorkspaceState>(() => {
    const apps: NavApp[] = (q.data?.apps ?? [])
      .filter((a) => APP_REGISTRY[a.key])
      .map((a) => ({
        key: a.key,
        to: APP_REGISTRY[a.key].path,
        label: a.name,
        description: a.description,
        icon: appIcon(a.icon),
        group: a.group,
      }));
    // nhóm theo thứ tự xuất hiện (server đã sắp theo order)
    const groups: NavGroup[] = [];
    for (const app of apps) {
      const g = groups.find((x) => x.title === app.group);
      if (g) g.items.push(app);
      else groups.push({ title: app.group, items: [app] });
    }
    const keys = new Set(apps.map((a) => a.key));
    return {
      workspace: q.data ?? null,
      loading: q.isLoading,
      error: (q.error as Error) ?? null,
      apps,
      groups,
      hasApp: (key) => keys.has(key),
    };
  }, [q.data, q.isLoading, q.error]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceState {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    // Chỉ xảy ra khi HMR lệch module lúc dev — không làm sập trang, lần render sau sẽ khớp lại.
    if (import.meta.env.DEV) console.warn("useWorkspace nằm ngoài WorkspaceProvider (thường do HMR) — dùng trạng thái rỗng.");
    return EMPTY_WORKSPACE;
  }
  return ctx;
}
