import { LuArrowLeft } from "react-icons/lu";
import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";

import { api, useItem } from "@/api";
import { useWorkspace } from "@/apps/WorkspaceProvider";
import { useAuth } from "@/auth/AuthProvider";
import { Card, ErrorBox, PageHeader, Spinner, Tabs } from "@/components/ui";
import { StatusBadge } from "@/components/ui/status";
import { date, money } from "@/lib/format";

import { AdvancesTable } from "../advances/AdvancesPage";
import { EmploymentTable } from "../employment/EmploymentPage";
import { SalaryEstimateCard } from "../attendance/SalaryEstimateCard";
import { AttendanceItemsTable, SalaryItemsTable } from "../payroll/PayrollPage";
import { CccdTab } from "./CccdTab";
import { ErasePersonalDataButton } from "./ErasePersonalDataButton";

function Info({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{value || "—"}</dd>
    </div>
  );
}

export default function WorkerDetailPage() {
  const id = Number(useParams().id);
  const worker = useItem(api.workers, id);
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState<"history" | "info" | "cccd" | "advances" | "attendance" | "salary" | "estimate">("history");
  const { hasApp } = useWorkspace();

  if (worker.isLoading) return <Spinner />;
  if (worker.error || !worker.data) return <ErrorBox error={worker.error ?? "Không tìm thấy"} />;
  const w = worker.data;
  // Mobile: thông tin cá nhân nằm trong tab riêng cho đỡ chiếm chỗ (data-ui-device đặt 1 lần ở index.html)
  const isMobile = document.documentElement.dataset.uiDevice === "mobile";
  const eraseButton = isAdmin && w.full_name !== "Đã xoá dữ liệu cá nhân" ? <ErasePersonalDataButton worker={w} /> : null;
  const info = (
    <Card className="p-5">
      <dl className="grid gap-4 mobile:gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Info label="Số điện thoại" value={w.phone} />
        <Info label="Giới tính / Ngày sinh" value={`${w.gender || "—"} · ${date(w.date_of_birth)}`} />
        <Info label="CCCD" value={`${w.cccd || "—"} (cấp ${date(w.cccd_issue_date)})`} />
        <Info label="Địa chỉ" value={w.address} />
        <Info label="Ngân hàng" value={w.bank_name && `${w.bank_name} · ${w.bank_account_number} · ${w.bank_account_name}`} />
        <Info label="Lương cơ bản" value={money(w.lcb)} />
        <Info label="Hồ sơ" value={<StatusBadge value={w.approval_status} />} />
        <Info label="Trạng thái" value={<StatusBadge value={w.status} />} />
      </dl>
    </Card>
  );

  return (
    <div>
      <Link to="/lao-dong" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <LuArrowLeft className="size-4" /> Danh sách lao động
      </Link>
      <PageHeader
        title={w.full_name || "Người lao động"}
        description={`UID ${w.uid || "—"} · Mã NV ${w.employee_code || "—"}`}
        actions={isMobile ? null : eraseButton}
      />

      {!isMobile && <div className="mb-5">{info}</div>}

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "history", label: "Lịch sử đi làm" },
          ...(isMobile ? [{ value: "info" as const, label: "Thông tin" }] : []),
          { value: "cccd", label: "CCCD" },
          ...(hasApp("advances") ? [{ value: "advances" as const, label: "Tạm ứng" }] : []),
          ...(hasApp("payroll")
            ? [
                { value: "attendance" as const, label: "Check công" },
                { value: "salary" as const, label: "Check lương" },
              ]
            : []),
          ...(hasApp("attendance") ? [{ value: "estimate" as const, label: "Lương ước tính" }] : []),
        ]}
      />
      {tab === "history" && <EmploymentTable params={{ worker: w.id }} />}
      {tab === "info" && (
        <>
          {info}
          {eraseButton && <div className="mt-3 flex justify-end">{eraseButton}</div>}
        </>
      )}
      {tab === "cccd" && <CccdTab worker={w} />}
      {tab === "advances" && <AdvancesTable params={{ worker: w.id }} />}
      {tab === "attendance" && <AttendanceItemsTable params={{ worker: w.id }} />}
      {tab === "salary" && <SalaryItemsTable params={{ worker: w.id }} />}
      {tab === "estimate" && <SalaryEstimateCard workerId={w.id} />}
    </div>
  );
}
