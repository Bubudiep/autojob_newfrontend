import { lazy, type ComponentType, type LazyExoticComponent } from "react";

/**
 * Registry app của NewFrontend: key (khớp AppModule.key ở backend) → đường dẫn + trang.
 *
 * Sidebar lấy danh sách app từ /api/workspace/ (đã lọc theo công ty + vai trò); chỉ app có key ở đây mới hiện.
 * Thêm app mới: 1) viết trang trong features/, 2) thêm 1 dòng dưới đây,
 * 3) tạo app cùng key ở admin → "Ứng dụng" (hoặc thêm vào backend/apps/modules/catalog.py).
 */
type Page = LazyExoticComponent<ComponentType>;
export type AppDef = { path: string; page: Page; children?: { path: string; page: Page }[] };

export const APP_REGISTRY: Record<string, AppDef> = {
  dashboard: { path: "/", page: lazy(() => import("@/features/dashboard/DashboardPage")) },
  workers: {
    path: "/lao-dong",
    page: lazy(() => import("@/features/workers/WorkersPage")),
    children: [{ path: "/lao-dong/:id", page: lazy(() => import("@/features/workers/WorkerDetailPage")) }],
  },
  employment: {
    path: "/lich-su-di-lam",
    page: lazy(() => import("@/features/employment/EmploymentPage")),
    children: [{ path: "/lich-su-di-lam/ngay-cong-cuoi", page: lazy(() => import("@/features/employment/LastWorkingDayPage")) }],
  },
  factories: { path: "/nha-may", page: lazy(() => import("@/features/factories/FactoriesPage")) },
  attendance: { path: "/cham-cong", page: lazy(() => import("@/features/attendance/AttendancePage")) },
  payroll: { path: "/bang-luong", page: lazy(() => import("@/features/payroll/PayrollPage")) },
  advances: { path: "/tam-ung", page: lazy(() => import("@/features/advances/AdvancesPage")) },
  "salary-holds": { path: "/giu-luong", page: lazy(() => import("@/features/salary-holds/SalaryHoldsPage")) },
  rankings: { path: "/xep-hang", page: lazy(() => import("@/features/rankings/RankingsPage")) },
  approvals: { path: "/phe-duyet", page: lazy(() => import("@/features/approvals/ApprovalsPage")) },
  complaints: { path: "/khieu-nai", page: lazy(() => import("@/features/approvals/ComplaintsPage")) },
  recruitment: { path: "/tuyen-dung", page: lazy(() => import("@/features/content/RecruitmentPage")) },
  guides: { path: "/huong-dan", page: lazy(() => import("@/features/content/GuidesPage")) },
  chat: { path: "/chat", page: lazy(() => import("@/features/chat/ChatPage")) },
  notebook: { path: "/so-tay", page: lazy(() => import("@/features/office/NotebookPage")) },
  "work-progress": { path: "/tien-do", page: lazy(() => import("@/features/office/WorkProgressPage")) },
  files: { path: "/tai-lieu", page: lazy(() => import("@/features/files/FilesPage")) },
  members: { path: "/tai-khoan", page: lazy(() => import("@/features/members/MembersPage")) },
  "action-logs": {
    path: "/nhat-ky",
    page: lazy(() => import("@/features/logs/ActionLogsPage")),
    children: [{ path: "/nhat-ky/da-xoa", page: lazy(() => import("@/features/logs/TrashPage")) }],
  },
  settings: { path: "/cai-dat", page: lazy(() => import("@/features/settings/SettingsPage")) },
  account: { path: "/ho-so", page: lazy(() => import("@/features/account/AccountPage")) },
};
