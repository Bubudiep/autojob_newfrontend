import { LuBan, LuCheck, LuSend, LuX } from "react-icons/lu";

import { api, useSave, type EmploymentHistory, type SalaryHold } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { Button } from "@/components/ui";
import { StatusBadge, statusOptions } from "@/components/ui/status";
import { dateTime, money } from "@/lib/format";

/**
 * Giữ lương: staff nhận giữ hộ tiền lương của NLĐ (đã nhận) → admin duyệt / từ chối (bắt buộc lý do)
 * → admin chi trả (disbursed) hoặc huỷ.
 */
export default function SalaryHoldsPage() {
  const { isWorker, isStaff, isAdmin, me } = useAuth();
  const save = useSave(api.salaryHolds);
  const now = () => new Date().toISOString();

  return (
    <ResourcePage<SalaryHold>
      title="Giữ lương"
      description={isWorker ? "Các khoản lương đang được giữ hộ" : "Theo dõi các khoản giữ lương của người lao động"}
      resource={api.salaryHolds}
      searchable={!isWorker}
      searchPlaceholder="Tìm theo tên, mã NV…"
      filters={[
        { name: "status", label: "Trạng thái", options: statusOptions(["received", "approved", "rejected", "disbursed", "cancelled"]) },
        ...(isWorker ? [] : [{ name: "factory", label: "Nhà máy", resource: api.factories }]),
      ]}
      columns={[
        {
          key: "worker",
          header: "Người lao động",
          render: (h) => (
            <div>
              <p className="font-medium text-foreground">{h.worker_name}</p>
              <p className="text-xs text-muted-foreground">{h.employee_code} · {h.factory_label}</p>
            </div>
          ),
        },
        { key: "amount", header: "Số tiền", sortable: true, render: (h) => <span className="font-medium">{money(h.amount)}</span> },
        { key: "staff", header: "Người giữ", render: (h) => (
          <div>
            <p>{h.staff_label}</p>
            <p className="text-xs text-muted-foreground">{h.staff_bank_name} · {h.staff_bank_account_number}</p>
          </div>
        ) },
        { key: "content", header: "Nội dung", className: "max-w-56" },
        { key: "created_at", header: "Ngày", sortable: true, render: (h) => dateTime(h.created_at) },
        { key: "status", header: "Trạng thái", render: (h) => (
          <div>
            <StatusBadge value={h.status} />
            {h.rejection_reason && <p className="mt-1 text-xs text-destructive">{h.rejection_reason}</p>}
          </div>
        ) },
      ]}
      fields={[
        { name: "employment_history", label: "Lịch sử đi làm", type: "relation", resource: api.employmentHistories, required: true,
          relationParams: { status: "working" },
          optionLabel: (h: EmploymentHistory) => `${h.worker_label} · ${h.factory_label} (${h.employee_code || "—"})`, only: "create", wide: true },
        { name: "worker", label: "Người lao động", type: "relation", resource: api.workers, required: true, only: "create" },
        { name: "factory", label: "Nhà máy", type: "relation", resource: api.factories, required: true, only: "create" },
        { name: "worker_name", label: "Tên NLĐ", required: true },
        { name: "employee_code", label: "Mã NV" },
        { name: "company_name", label: "Công ty / nhà máy", required: true },
        { name: "amount", label: "Số tiền", type: "money", required: true },
        { name: "staff_bank_name", label: "Ngân hàng người giữ", required: true },
        { name: "staff_bank_account_number", label: "STK người giữ", required: true },
        { name: "staff_bank_account_name", label: "Chủ TK người giữ", required: true },
        { name: "content", label: "Nội dung", type: "textarea", required: true },
      ]}
      createDefaults={{ staff: me?.id }}
      canCreate={isStaff}
      canEdit={(h) => isAdmin || (isStaff && h.status === "received")}
      canDelete={isAdmin}
      createLabel="Báo giữ lương"
      rowActions={(h) =>
        isAdmin ? (
          <>
            {h.status === "received" && (
              <>
                <Button size="sm" variant="success" icon={<LuCheck className="size-3.5" />}
                  onClick={() => save.mutate({ id: h.id, data: { status: "approved", approved_by: me?.id, approved_at: now() } as Partial<SalaryHold> })}>
                  Duyệt
                </Button>
                <Button size="sm" variant="ghost" className="text-destructive" icon={<LuX className="size-3.5" />}
                  onClick={() => {
                    const reason = prompt("Lý do từ chối (bắt buộc)?");
                    if (reason) save.mutate({ id: h.id, data: { status: "rejected", rejection_reason: reason, rejected_by: me?.id, rejected_at: now() } as Partial<SalaryHold> });
                  }}>
                  Từ chối
                </Button>
              </>
            )}
            {h.status === "approved" && (
              <Button size="sm" variant="secondary" icon={<LuSend className="size-3.5" />}
                onClick={() => save.mutate({ id: h.id, data: { status: "disbursed", disbursed_by: me?.id, disbursed_at: now() } as Partial<SalaryHold> })}>
                Đã chi
              </Button>
            )}
            {(h.status === "received" || h.status === "approved") && (
              <Button size="sm" variant="ghost" icon={<LuBan className="size-3.5" />}
                onClick={() => confirm("Huỷ khoản giữ lương này?") && save.mutate({ id: h.id, data: { status: "cancelled", cancelled_at: now() } })}>
                Huỷ
              </Button>
            )}
          </>
        ) : null
      }
    />
  );
}
