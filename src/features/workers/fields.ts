import { BANK_NAMES } from "@/lib/vietqr";
import type { FormField } from "@/components/resource/types";
import { statusOptions } from "@/components/ui/status";

export const GENDER_OPTIONS = [
  { value: "Nam", label: "Nam" },
  { value: "Nữ", label: "Nữ" },
  { value: "Khác", label: "Khác" },
];

export const WORKER_FIELDS: FormField[] = [
  { name: "full_name", label: "Họ tên", required: true },
  { name: "phone", label: "Số điện thoại" },
  { name: "uid", label: "Mã UID" },
  { name: "employee_code", label: "Mã nhân viên" },
  { name: "gender", label: "Giới tính", type: "select", options: GENDER_OPTIONS },
  { name: "date_of_birth", label: "Ngày sinh", type: "date" },
  { name: "cccd", label: "Số CCCD" },
  { name: "cccd_issue_date", label: "Ngày cấp CCCD", type: "date" },
  { name: "address", label: "Địa chỉ", wide: true },
  { name: "bank_name", label: "Ngân hàng", suggestions: BANK_NAMES, placeholder: "Gõ để tìm ngân hàng" },
  { name: "bank_account_number", label: "Số tài khoản" },
  { name: "bank_account_name", label: "Chủ tài khoản" },
  { name: "bank_account_note", label: "Ghi chú tài khoản", placeholder: "VD: tài khoản người thân" },
  { name: "lcb", label: "Lương cơ bản", type: "money" },
  { name: "chuyen_can", label: "Chuyên cần", type: "money" },
  { name: "doi_song", label: "Đời sống", type: "money" },
  { name: "tham_nien", label: "Thâm niên", type: "money" },
  { name: "default_hc_hours", label: "Giờ HC mặc định", type: "number" },
  { name: "default_ot_hours", label: "Giờ OT mặc định", type: "number" },
  { name: "approval_status", label: "Duyệt hồ sơ", type: "select", options: statusOptions(["pending", "approved", "rejected"]), required: true },
  { name: "status", label: "Trạng thái", type: "select", options: statusOptions(["active", "disabled"]), required: true },
];
