/** Toàn bộ endpoint backend. Mỗi resource ứng với `apps/api/resources.py` ở backend. */
import { prepareUpload } from "@/lib/image";

import { http, postDownload } from "./http";
import { createResource } from "./resource";
import type * as T from "./types";

export const api = {
  // Lao động & nhà máy
  workers: createResource<T.Worker>("workers"),
  cccdVersions: createResource<T.CccdVersion>("cccd-versions"),
  factories: createResource<T.Factory>("factories"),
  factoryManagers: createResource<T.FactoryManager>("factory-managers"),
  recruitmentEntities: createResource<T.RecruitmentEntity>("recruitment-entities"),
  recruitmentAreas: createResource<T.RecruitmentArea>("recruitment-areas"),
  employmentHistories: createResource<T.EmploymentHistory>("employment-histories"),
  // Chấm công / lương / tạm ứng
  attendanceRecords: createResource<T.AttendanceRecord>("attendance-records"),
  attendanceBatches: createResource<T.ImportBatch>("attendance-batches"),
  attendanceItems: createResource<T.AttendanceItem>("attendance-items"),
  salaryBatches: createResource<T.ImportBatch>("salary-batches"),
  salaryItems: createResource<T.SalaryItem>("salary-items"),
  advances: createResource<T.Advance>("advances"),
  salaryHolds: createResource<T.SalaryHold>("salary-holds"),
  // Phê duyệt
  approvalRequests: createResource<T.ApprovalRequest>("approval-requests"),
  approvalResponses: createResource<T.ApprovalResponse>("approval-responses"),
  complaints: createResource<T.Complaint>("complaints"),
  // Nội dung
  recruitments: createResource<T.Recruitment>("recruitments"),
  guides: createResource<T.Guide>("guides"),
  guideDocuments: createResource<T.GuideDocument>("guide-documents"),
  transportContacts: createResource<T.TransportContact>("transport-contacts"),
  // Chat
  chatRooms: createResource<T.ChatRoom>("chat-rooms"),
  chatRoomMembers: createResource<T.ChatRoomMember>("chat-room-members"),
  chatJoinRequests: createResource<T.ChatJoinRequest>("chat-join-requests"),
  chatMessages: createResource<T.ChatMessage>("chat-messages"),
  // Văn phòng
  notebookCategories: createResource<T.NotebookCategory>("notebook-categories"),
  notebookEntries: createResource<T.NotebookEntry>("notebook-entries"),
  workProgressTabs: createResource<T.WorkProgressTab>("work-progress-tabs"),
  workProgressStatuses: createResource<T.WorkProgressStatus>("work-progress-statuses"),
  workProgressTasks: createResource<T.WorkProgressTask>("work-progress-tasks"),
  // Hệ thống
  actionLogs: createResource<T.ActionLog>("action-logs"),
  trash: {
    ...createResource<T.DeletedRecord>("trash"),
    restore: (id: T.ID) => http<T.DeletedRecord>(`/api/trash/${id}/restore/`, { method: "POST" }),
  },
  members: createResource<T.Member>("members"),
  files: {
    ...createResource<T.CompanyFile>("files"),
    async upload(file: File, category = "documents") {
      const fd = new FormData();
      fd.append("file", await prepareUpload(file));
      fd.append("category", category);
      return http<T.CompanyFile>("/api/files/", { method: "POST", body: fd });
    },
    downloadPath: (id: T.ID) => `/api/files/${id}/download/`,
    inlinePath: (id: T.ID) => `/api/files/${id}/download/?inline=1`,
  },

  me: {
    key: "me",
    get: () => http<T.Me>("/api/me/", { noCompany: true }),
    update: (data: Partial<Pick<T.Me, "full_name" | "email" | "phone">> & { profile?: Partial<T.Profile> }) =>
      http<T.Me>("/api/me/", { method: "PATCH", body: data, noCompany: true }),
    changePassword: (data: { old_password?: string; new_password: string }) =>
      http<{ ok: boolean }>("/api/me/change-password/", { method: "POST", body: data, noCompany: true }),
  },
  backup: {
    /** Chủ công ty + quản trị công ty. File .ajbak mã hoá bằng `password` — mất mật khẩu là không khôi phục được. */
    export: (password: string, fallbackName: string) => postDownload("/api/backup/export/", { password }, fallbackName),
    restore(file: File, password: string, dryRun: boolean) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("password", password);
      fd.append("dry_run", dryRun ? "true" : "false");
      return http<T.RestoreResult>("/api/backup/restore/", { method: "POST", body: fd });
    },
  },
  settings: {
    key: "settings",
    get: () => http<T.CompanySettings>("/api/settings/"),
    /** `apply_prefix_to_workers`: đổi luôn tiền tố UID của NLĐ hiện có */
    update: (data: Partial<T.CompanySettings> & { apply_prefix_to_workers?: boolean }) =>
      http<T.CompanySettings>("/api/settings/", { method: "PATCH", body: data }),
    prefixPreview: (prefix: string) => http<T.PrefixPreview>("/api/settings/prefix-preview/", { query: { prefix } }),
    plan: () => http<T.CompanyPlan>("/api/settings/plan/"),
  },
  /** Giao diện + danh sách app của công ty (quản trị nền tảng cấu hình ở admin/). */
  workspace: {
    key: "workspace",
    get: () => http<T.Workspace>("/api/workspace/"),
  },
  dashboard: {
    key: "dashboard",
    stats: () => http<T.DashboardStats>("/api/dashboard/stats/"),
  },
};
