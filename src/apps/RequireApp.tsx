import type { ReactNode } from "react";
import { LuLock } from "react-icons/lu";
import { Link } from "react-router";

import { EmptyState } from "@/components/ui";

import { useWorkspace } from "./WorkspaceProvider";

/** Chỉ mở trang khi app đang bật cho công ty và vai trò của user được dùng. */
export function RequireApp({ appKey, children }: { appKey: string; children: ReactNode }) {
  const { hasApp, loading } = useWorkspace();
  if (loading) return null;
  if (!hasApp(appKey))
    return (
      <EmptyState
        icon={LuLock}
        title="Ứng dụng này chưa được bật cho bạn"
        description="Công ty chưa dùng ứng dụng này, hoặc vai trò của bạn không được phép. Liên hệ quản trị nếu cần."
        action={<Link to="/" className="mt-2 text-sm font-medium text-brand-600 hover:underline">Về trang chủ</Link>}
      />
    );
  return children;
}
