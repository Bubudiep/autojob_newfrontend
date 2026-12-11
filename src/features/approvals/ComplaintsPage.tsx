import { api, type Complaint } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import type { FormField } from "@/components/resource/types";
import { StatusBadge, statusOptions } from "@/components/ui/status";
import { dateTime, money } from "@/lib/format";

const TYPES = [
  { value: "complaint", label: "Khiếu nại / góp ý" },
  { value: "advance", label: "Xin ứng lương" },
];

export default function ComplaintsPage() {
  const { isWorker, isStaff, isAdmin } = useAuth();

  const fields: FormField[] = [
    { name: "type", label: "Loại", type: "select", options: TYPES, required: true },
    { name: "advance_amount", label: "Số tiền (nếu xin ứng)", type: "money" },
    { name: "content", label: "Nội dung", type: "textarea", required: true },
    ...(isWorker
      ? []
      : [
          { name: "full_name", label: "Họ tên" },
          { name: "phone", label: "Số điện thoại" },
          { name: "status", label: "Trạng thái", type: "select" as const, options: statusOptions(["pending", "accepted", "rejected"]), only: "edit" as const },
          { name: "admin_note", label: "Phản hồi của công ty", type: "textarea" as const, only: "edit" as const },
        ]),
  ];

  return (
    <ResourcePage<Complaint>
      title="Khiếu nại & góp ý"
      description={isWorker ? "Gửi khiếu nại, góp ý cho công ty" : "Tiếp nhận và phản hồi khiếu nại của người lao động"}
      resource={api.complaints}
      searchable={false}
      filters={[
        { name: "status", label: "Trạng thái", options: statusOptions(["pending", "accepted", "rejected"]) },
        { name: "type", label: "Loại", options: TYPES },
      ]}
      columns={[
        ...(isWorker ? [] : [{ key: "worker", header: "Người gửi", render: (c: Complaint) => c.worker_label || c.full_name || "—" }]),
        { key: "type", header: "Loại", render: (c) => TYPES.find((t) => t.value === c.type)?.label },
        { key: "content", header: "Nội dung", className: "max-w-md whitespace-pre-wrap" },
        { key: "advance_amount", header: "Số tiền", render: (c) => (Number(c.advance_amount) ? money(c.advance_amount) : "—") },
        { key: "created_at", header: "Ngày gửi", sortable: true, render: (c) => dateTime(c.created_at) },
        { key: "status", header: "Trạng thái", render: (c) => (
          <div>
            <StatusBadge value={c.status} />
            {c.admin_note && <p className="mt-1 text-xs text-muted-foreground">{c.admin_note}</p>}
          </div>
        ) },
      ]}
      fields={fields}
      createDefaults={{ type: "complaint" }}
      canCreate
      canEdit={isStaff}
      canDelete={isAdmin}
      createLabel="Gửi khiếu nại"
    />
  );
}
