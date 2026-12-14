import { useState } from "react";
import { LuCalendarSearch, LuFileDown, LuLogOut } from "react-icons/lu";
import { Link } from "react-router";

import { api, useSave, type EmploymentHistory, type ListParams } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import type { FormField } from "@/components/resource/types";
import { Button } from "@/components/ui";
import { StatusBadge, statusOptions } from "@/components/ui/status";
import { date } from "@/lib/format";

import { ExportDialog } from "./ExportDialog";

const SNAP_HINT = "Để trống khi báo đi làm thì lấy theo hồ sơ NLĐ";

const FIELDS: FormField[] = [
  { name: "worker", label: "Người lao động", type: "relation", resource: api.workers, required: true, only: "create" },
  { name: "factory", label: "Nhà máy", type: "relation", resource: api.factories, required: true },
  { name: "main_house", label: "Nhà chính", type: "relation", resource: api.recruitmentEntities },
  { name: "recruiter_staff", label: "Người tuyển (staff)", type: "relation", resource: api.members, relationParams: { role: "staff" } },
  { name: "recruiter_partner", label: "Đối tác tuyển", type: "relation", resource: api.recruitmentEntities },
  { name: "employee_code", label: "Mã nhân viên tại nhà máy" },
  { name: "uid", label: "UID lịch sử" },
  { name: "join_date", label: "Ngày vào làm", type: "date", required: true },
  { name: "leave_date", label: "Ngày nghỉ", type: "date", hint: "Có ngày nghỉ (đến hôm nay) thì tự chuyển Đã nghỉ" },
  { name: "worker_name_snapshot", label: "Họ tên (lúc vào làm)", hint: SNAP_HINT },
  { name: "worker_cccd_snapshot", label: "CCCD (lúc vào làm)", hint: SNAP_HINT },
  { name: "worker_date_of_birth_snapshot", label: "Ngày sinh (lúc vào làm)", type: "date" },
  { name: "cccd_issue_date", label: "Ngày cấp CCCD", type: "date" },
  { name: "worker_tax_code_snapshot", label: "Mã số thuế" },
  { name: "hometown_snapshot", label: "Quê quán" },
  { name: "worker_address_snapshot", label: "Địa chỉ", wide: true, hint: SNAP_HINT },
  { name: "note", label: "Ghi chú", type: "textarea" },
];

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Bảng lịch sử đi làm (dùng cả trong trang chi tiết NLĐ). */
export function EmploymentTable({ params, embedded = true }: { params?: ListParams; embedded?: boolean }) {
  const { isStaff, isAdmin, isWorker } = useAuth();
  const save = useSave(api.employmentHistories);
  const [exporting, setExporting] = useState(false);

  return (
    <ResourcePage<EmploymentHistory>
      embedded={embedded}
      hideFiltersOnMobile={embedded}
      headerActions={
        !embedded && isStaff ? (
          <>
            <Button variant="secondary" icon={<LuFileDown />} onClick={() => setExporting(true)}>
              Xuất Excel
            </Button>
            <Link to="/lich-su-di-lam/ngay-cong-cuoi">
              <Button variant="secondary" icon={<LuCalendarSearch />}>
                Tìm ngày công cuối
              </Button>
            </Link>
            {exporting && <ExportDialog open onClose={() => setExporting(false)} />}
          </>
        ) : null
      }
      title="Lịch sử đi làm"
      description={isWorker ? "Các nhà máy bạn đã và đang làm" : "Vào / nghỉ nhà máy của người lao động"}
      resource={api.employmentHistories}
      params={params}
      defaultOrdering="-join_date"
      searchable={!isWorker}
      searchPlaceholder="Tìm theo tên, mã NV, UID, CCCD…"
      filters={
        isWorker
          ? []
          : [
              { name: "status", label: "Trạng thái", options: statusOptions(["working", "left"]) },
              { name: "factory", label: "Nhà máy", resource: api.factories },
            ]
      }
      columns={[
        {
          key: "worker",
          header: "Người lao động",
          render: (h) => (
            <div>
              <p className="font-medium text-foreground">{h.worker_label || h.worker_name_snapshot}</p>
              <p className="text-xs text-muted-foreground">CCCD {h.worker_cccd_snapshot || "—"}</p>
            </div>
          ),
        },
        { key: "factory", header: "Nhà máy", render: (h) => h.factory_label },
        { key: "employee_code", header: "Mã NV" },
        { key: "join_date", header: "Vào làm", sortable: true, render: (h) => date(h.join_date) },
        { key: "leave_date", header: "Nghỉ", sortable: true, render: (h) => date(h.leave_date) },
        { key: "recruiter_staff", header: "Người tuyển", render: (h) => h.recruiter_staff_label || h.recruiter_partner_label || "—" },
        { key: "status", header: "Trạng thái", render: (h) => <StatusBadge value={h.status} /> },
      ]}
      fields={FIELDS}
      createDefaults={{ join_date: today(), ...params }}
      canCreate={isStaff}
      canEdit={isStaff}
      canDelete={isAdmin}
      createLabel="Báo đi làm"
      rowActions={(h) =>
        isStaff && h.status === "working" ? (
          <Button
            size="sm"
            variant="ghost"
            icon={<LuLogOut className="size-3.5" />}
            loading={save.isPending && save.variables?.id === h.id}
            onClick={() =>
              confirm(`Báo nghỉ cho ${h.worker_label} từ hôm nay?`) &&
              save.mutate({ id: h.id, data: { leave_date: today() } })
            }
          >
            Báo nghỉ
          </Button>
        ) : null
      }
    />
  );
}

export default function EmploymentPage() {
  return <EmploymentTable embedded={false} />;
}
