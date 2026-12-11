import { createContext } from "react";
import type { IconType } from "react-icons";

import type { Workspace } from "@/api";

/**
 * Context tách riêng khỏi WorkspaceProvider.tsx: khi sửa provider, Vite HMR chạy lại module đó
 * nhưng không tạo Context mới → các trang lazy vẫn khớp với Provider đang chạy.
 */

/** Một mục trên sidebar = app công ty được dùng + đường dẫn trong registry. */
export type NavApp = { key: string; to: string; label: string; description: string; icon: IconType; group: string };
export type NavGroup = { title: string; items: NavApp[] };

export type WorkspaceState = {
  workspace: Workspace | null;
  loading: boolean;
  error: Error | null;
  apps: NavApp[];
  groups: NavGroup[];
  hasApp: (key: string) => boolean;
};

export const EMPTY_WORKSPACE: WorkspaceState = {
  workspace: null,
  loading: true,
  error: null,
  apps: [],
  groups: [],
  hasApp: () => false,
};

export const WorkspaceContext = createContext<WorkspaceState | null>(null);
