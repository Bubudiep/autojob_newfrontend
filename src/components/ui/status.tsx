import { Badge, type Tone } from "./index";

/** Nhãn + màu cho các trạng thái dùng chung trong app. */
const STATUS: Record<string, [string, Tone]> = {
  // chung
  active: ["Hoạt động", "green"],
  inactive: ["Ngừng", "slate"],
  disabled: ["Khoá", "red"],
  pending: ["Chờ duyệt", "amber"],
  approved: ["Đã duyệt", "green"],
  rejected: ["Từ chối", "red"],
  completed: ["Hoàn tất", "blue"],
  // lịch sử đi làm
  working: ["Đang làm", "green"],
  left: ["Đã nghỉ", "slate"],
  // tạm ứng
  recruiter_approved: ["NVTD đã duyệt", "blue"],
  accepted: ["Đã duyệt", "green"],
  // giữ lương
  received: ["Đã nhận", "amber"],
  disbursed: ["Đã chi", "blue"],
  cancelled: ["Đã huỷ", "slate"],
  // sổ tay
  done: ["Xong", "green"],
  other: ["Khác", "slate"],
  // thu hồi
  none: ["Chưa thu hồi", "slate"],
  recovered: ["Đã thu hồi", "green"],
  unrecoverable: ["Không thu hồi được", "red"],
};

export function StatusBadge({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-muted-foreground">—</span>;
  const [label, tone] = STATUS[value] ?? [value, "slate" as Tone];
  return <Badge tone={tone}>{label}</Badge>;
}

export const ROLE_LABEL: Record<string, string> = {
  owner: "Chủ công ty",
  admin: "Quản trị",
  staff: "Nhân viên",
  worker: "Người lao động",
};

export function RoleBadge({ role }: { role: string }) {
  const tone: Tone = role === "owner" ? "indigo" : role === "admin" ? "blue" : role === "staff" ? "green" : "slate";
  return <Badge tone={tone}>{ROLE_LABEL[role] ?? role}</Badge>;
}

export function statusOptions(values: string[]) {
  return values.map((v) => ({ value: v, label: STATUS[v]?.[0] ?? v }));
}
