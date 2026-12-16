/** Kiểu dữ liệu trả về từ backend. FK có thêm `<field>_label` (tên hiển thị). */

export type ID = number;
export type Role = "owner" | "admin" | "staff" | "worker";

export type Paginated<T> = { count: number; next: string | null; previous: string | null; results: T[] };

type Base = { id: ID; legacy_id?: string; created_at: string; updated_at: string };
type Label<K extends string> = { [P in `${K}_label`]: string | null };

// --- Tài khoản ---------------------------------------------------------------
export type Profile = {
  avatar: ID | null;
  gender: string;
  date_of_birth: string | null;
  address: string;
  hometown: string;
  cccd: string;
  cccd_issue_date: string | null;
  position: string;
  department: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_name: string;
  note: string;
};

export type MyCompany = {
  code: string;
  name: string;
  short_name: string;
  primary_color: string;
  logo_url: string | null;
  avatar_url: string | null;
  background_url: string | null;
  slogan: string;
  about: string;
  api_key: string;
  plan_name: string | null;
  plan_expires_at: string | null;
  /** gói đã hết hạn → API công ty bị chặn (AJ-111) */
  plan_expired?: boolean;
};

export type Me = {
  id: ID;
  username: string;
  login_id: string;
  full_name: string;
  email: string;
  phone: string;
  role: Role | "";
  must_change_password: boolean;
  is_platform_admin: boolean;
  company: MyCompany | null;
  profile: Profile | null;
  worker_id: ID | null;
  last_login: string | null;
  /** Quản trị nền tảng đang vào công ty ở chế độ quản trị (quyền owner, token ngắn hạn). */
  admin_mode: boolean;
};

export type Member = {
  id: ID;
  username: string;
  login_id: string;
  role: Role;
  full_name: string;
  email: string;
  phone: string;
  is_active: boolean;
  must_change_password: boolean;
  last_login: string | null;
  date_joined: string;
  password?: string;
  profile?: Partial<Profile>;
};

// --- Lao động & nhà máy -------------------------------------------------------
export type Worker = Base &
  Label<"user"> & {
    user: ID | null;
    uid: string;
    employee_code: string;
    full_name: string;
    phone: string;
    email: string;
    gender: string;
    date_of_birth: string | null;
    address: string;
    cccd: string;
    cccd_issue_date: string | null;
    bank_name: string;
    bank_account_number: string;
    bank_account_name: string;
    bank_account_note: string;
    bank_info_status: string;
    lcb: string;
    chuyen_can: string;
    doi_song: string;
    tham_nien: string;
    default_hc_hours: string;
    default_ot_hours: string;
    attendance_cutoff_day: number | null;
    approval_status: "pending" | "approved" | "rejected";
    status: "active" | "disabled";
    chat_blocked: boolean;
    company_text: string;
  };

export type CccdVersion = Base &
  Label<"worker" | "front_image" | "back_image"> & {
    worker: ID | null;
    cccd_number: string;
    front_image: ID | null;
    back_image: ID | null;
    is_current: boolean;
    note: string;
  };

export type Factory = Base & {
  code: string;
  name: string;
  address: string;
  hotline: string;
  attendance_cutoff_day: number | null;
  status: "active" | "inactive";
  note: string;
  advance_limit: string;
};

export type FactoryManager = Base &
  Label<"factory" | "staff"> & {
    factory: ID;
    staff: ID;
    active_from: string | null;
    active_to: string | null;
    status: "active" | "inactive";
    note: string;
  };

export type RecruitmentEntity = Base & {
  name: string;
  address: string;
  hotline: string;
  note: string;
  status: "active" | "inactive";
};

export type RecruitmentArea = Base & { name: string; note: string };

export type EmploymentHistory = Base &
  Label<"worker" | "factory" | "main_house" | "recruiter_staff" | "recruiter_partner" | "cccd_version"> & {
    worker: ID;
    factory: ID;
    main_house: ID | null;
    recruiter_staff: ID | null;
    recruiter_partner: ID | null;
    cccd_version: ID | null;
    uid: string;
    employee_code: string;
    join_date: string;
    leave_date: string | null;
    status: "working" | "left";
    note: string;
    worker_name_snapshot: string;
    worker_cccd_snapshot: string;
    worker_tax_code_snapshot: string;
    worker_address_snapshot: string;
    worker_date_of_birth_snapshot: string | null;
    hometown_snapshot: string;
  };

// --- Chấm công / lương ---------------------------------------------------------
export type AttendanceRecord = Base &
  Label<"worker"> & {
    worker: ID;
    date: string;
    shift: "day" | "night";
    is_holiday: boolean;
    is_sunday: boolean;
    hc_hours: string;
    ot_hours: string;
    note: string;
  };

export type ImportBatch = Base &
  Label<"source_file"> & {
    month: string;
    round_no: number;
    note: string;
    total_users: number;
    total_rows: number;
    source_file: ID | null;
  };

export type AttendanceItem = Base &
  Label<"batch" | "worker"> & {
    batch: ID | null;
    worker: ID | null;
    month: string;
    round_no: number;
    rows: Record<string, unknown>[] | null;
    summary: Record<string, unknown> | null;
  };

export type SalaryLine = { label?: string; name?: string; value?: number | string; amount?: number | string };
export type SalaryItem = Base &
  Label<"batch" | "worker"> & {
    batch: ID | null;
    worker: ID | null;
    month: string;
    round_no: number;
    personal: Record<string, unknown> | null;
    wage_lines: SalaryLine[] | null;
    allowance_lines: SalaryLine[] | null;
    deduction_lines: SalaryLine[] | null;
    totals: Record<string, unknown> | null;
  };

export type AdvanceStatus = "pending" | "recruiter_approved" | "accepted" | "rejected";
export type Advance = Base &
  Label<"worker" | "requested_by" | "recruiter"> & {
    worker: ID | null;
    amount: string;
    status: AdvanceStatus;
    employee_code: string;
    full_name: string;
    company_name: string;
    phone: string;
    reason: string;
    join_date: string | null;
    requested_by: ID | null;
    recruiter: ID | null;
    recruiter_note: string;
    admin_note: string;
    resolved_at: string | null;
    bank_name: string;
    bank_account_number: string;
    bank_account_name: string;
    payout_method: "" | "bank_transfer" | "cash";
    disbursed: boolean;
    disbursed_at: string | null;
    recovery_status: "none" | "recovered" | "unrecoverable";
    recovery_note: string;
    recovered_at: string | null;
  };

export type SalaryHoldStatus = "received" | "approved" | "rejected" | "disbursed" | "cancelled";
export type SalaryHold = Base &
  Label<"worker" | "employment_history" | "staff" | "factory" | "approved_by" | "rejected_by" | "disbursed_by"> & {
    worker: ID;
    employment_history: ID;
    staff: ID;
    factory: ID;
    worker_name: string;
    employee_code: string;
    company_name: string;
    staff_bank_name: string;
    staff_bank_account_number: string;
    staff_bank_account_name: string;
    amount: string;
    content: string;
    status: SalaryHoldStatus;
    approved_at: string | null;
    rejected_at: string | null;
    rejection_reason: string;
    disbursed_at: string | null;
    cancelled_at: string | null;
  };

// --- Phê duyệt ----------------------------------------------------------------
export type ApprovalRequest = Base &
  Label<"creator"> & {
    title: string;
    content: string;
    amount: string;
    creator: ID;
    admins: ID[];
    images: ID[];
    excel_files: ID[];
    status: "pending" | "approved" | "rejected" | "completed";
    completed_at: string | null;
  };

export type ApprovalResponse = Base &
  Label<"request" | "admin"> & {
    request: ID;
    admin: ID;
    status: "pending" | "approved" | "rejected";
    note: string;
    responded_at: string | null;
  };

export type Complaint = Base &
  Label<"worker"> & {
    worker: ID | null;
    type: "complaint" | "advance";
    content: string;
    advance_amount: string;
    status: "pending" | "accepted" | "rejected";
    full_name: string;
    company_name: string;
    phone: string;
    admin_note: string;
    resolved_at: string | null;
  };

// --- Nội dung -------------------------------------------------------------------
export type Recruitment = Base & {
  company_name: string;
  area: string;
  images: ID[];
  map_url: string;
  interview_time: string;
  genders: string[];
  salary_base: string;
  allowance: string;
  short_term_salary: string;
  bonus_other: string;
  documents: string;
  notes: string;
  introduction: string;
  admin_phone: string;
  recruitment_deadline: string;
  production_qc: string;
  production_qc_note: string;
  work_posture: string;
  environment: string;
  employment_type: string;
  is_active: boolean;
};

export type Guide = Base & {
  title: string;
  icon: string;
  content: string;
  font_size: number | null;
  order: number;
  target_type: "all" | "users" | "factories";
};

export type GuideDocument = Base & { title: string; description: string; files: ID[]; order: number };

export type TransportContact = Base &
  Label<"user" | "edited_by"> & { title: string; phone: string; run_time: string; carrier_name: string };

// --- Chat ----------------------------------------------------------------------
export type ChatRoom = Base & Label<"created_by"> & { name: string; description: string; is_default: boolean };
export type ChatRoomMember = Base & Label<"room" | "user"> & { room: ID; user: ID };
export type ChatJoinRequest = Base &
  Label<"room" | "user" | "handled_by"> & { room: ID; user: ID; status: "pending" | "approved" | "rejected" };
export type ChatMessage = Base & Label<"room" | "user"> & { room: ID; user: ID | null; content: string };

// --- Văn phòng -----------------------------------------------------------------
export type NotebookCategory = Base & { name: string };
export type NotebookEntry = Base &
  Label<"category" | "worker" | "created_by"> & {
    date: string | null;
    category: ID | null;
    worker: ID | null;
    other_person: string;
    amount: string;
    note: string;
    status: "pending" | "done" | "cancelled" | "other";
  };
export type WorkProgressTab = Base & { name: string; position: number };
export type WorkProgressStatus = Base & Label<"tab"> & { tab: ID; name: string; position: number };
export type WorkProgressTask = Base & Label<"tab" | "status"> & { tab: ID; status: ID; name: string; position: number };

// --- Hệ thống ------------------------------------------------------------------
export type ActionLog = Base &
  Label<"actor" | "target_user"> & {
    actor: ID | null;
    actor_role_snapshot: string;
    target_user: ID | null;
    target_collection: string;
    target_record: string;
    action: string;
    before: unknown;
    after: unknown;
    note: string;
  };

export type CompanyFile = {
  id: ID;
  category: string;
  original_name: string;
  size: number;
  content_type: string;
  uploaded_by: string | null;
  created_at: string;
};

export type CompanySettings = {
  company_code: string;
  display_name: string;
  company_name: string;
  slogan: string;
  address: string;
  hotline: string;
  email: string;
  about: string;
  logo: ID | null;
  advance_limit: string;
  advance_rules: string;
  account_code_prefix: string;
  allow_advance_after_leave: boolean;
  advance_reporting_enabled: boolean;
  worker_create_managers_only: boolean;
  staff_see_recruited: boolean;
  staff_see_managed_factories: boolean;
  staff_employment_factory_scope: "assigned" | "all";
};

/** Kết quả nếu áp dụng tiền tố mới cho UID của NLĐ hiện có. */
export type PrefixPreview = { prefix: string; count: number; renumbered: number; samples: { from: string; to: string }[] };

export type DashboardStats =
  | { role: "worker"; worker_id: ID | null; current_factory: string | null; advances_pending: number; worker_bank_set?: boolean }
  | {
      role: Exclude<Role, "worker">;
      workers_total: number;
      workers_pending: number;
      working_total: number;
      working_by_factory: { factory__name: string; total: number }[];
      advances_pending: number;
      salary_holds_open: number;
      approvals_pending: number;
    };

// --- Workspace (NewFrontend): giao diện + app trên sidebar của công ty ----------------
export type ThemeVars = {
  primary: string;
  sidebar: "light" | "dark" | "brand";
  radius: "sharp" | "default" | "round";
  font: "be-vietnam-pro" | "inter" | "system";
  density: "compact" | "comfortable";
  page_bg: string;
  /** classic | glass (Liquid Glass — server chỉ trả glass khi gói công ty có tính năng này) */
  style: "classic" | "glass";
};

export type WorkspaceApp = {
  key: string;
  name: string;
  description: string;
  icon: string;
  group: string;
  order: number;
};

/** features: tính năng gói đang mở khoá (liquid_glass, desktop_client). */
export type Workspace = { company: MyCompany; theme: ThemeVars; features?: string[]; apps: WorkspaceApp[] };

// --- Sao lưu / khôi phục ---------------------------------------------------------
export type RestoreResult = {
  dry_run: boolean;
  backup_created_at: string | null;
  created: Record<string, number>;
  created_total: number;
  existing: number;
  skipped: number;
  skipped_samples: string[];
  files_restored: number;
};

export type DeletedRecord = {
  id: ID;
  collection: string;
  model_label: string;
  object_pk: string;
  title: string;
  related_count: number;
  deleted_by: ID | null;
  deleted_by_label: string | null;
  deleted_by_role: string;
  restored_at: string | null;
  restored_by: ID | null;
  restored_by_label: string | null;
  files: string[];
  created_at: string;
  /** Chỉ có ở GET chi tiết */
  snapshot?: { model: string; pk: ID; fields: Record<string, unknown> }[];
  nulled?: { model: string; pk: ID; field: string; value: unknown }[];
};
/** GET /api/settings/plan/ — gói dịch vụ của công ty (chủ / quản trị công ty). */
export interface PlanInfo {
  id: number;
  code: string;
  name: string;
  description: string;
  price_per_month: number;
  features: string[];
  max_users: number | null;
  max_workers: number | null;
  max_factories: number | null;
  max_partners: number | null;
  max_storage_bytes: number | null;
}
export interface PlanUsage {
  key: "users" | "workers" | "factories" | "partners" | "storage";
  label: string;
  used: number;
  limit: number | null;
  unit?: "bytes";
}
export interface CompanyPlan {
  plan: PlanInfo | null;
  plan_started_at: string | null;
  plan_expires_at: string | null;
  plan_expired: boolean;
  days_left: number | null;
  usage: PlanUsage[];
  plans: PlanInfo[];
}
