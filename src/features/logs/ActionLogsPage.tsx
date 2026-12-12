import { useState } from "react";
import { useNavigate } from "react-router";
import { LuTrash2 } from "react-icons/lu";

import { api, type ActionLog } from "@/api";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { Button, Modal } from "@/components/ui";
import { dateTime } from "@/lib/format";

const ACTIONS: Record<string, string> = {
  create: "Tạo",
  update: "Sửa",
  delete: "Xoá",
  export: "Xuất file",
  import: "Nhập file",
  report_advance: "Báo ứng",
  report_leave: "Báo nghỉ",
  report_join: "Báo đi làm",
  update_bank: "Cập nhật STK",
  check_payroll: "Xem lương",
  restore: "Khôi phục",
  purge: "Xoá vĩnh viễn",
  view_personal: "Xem dữ liệu cá nhân",
  erase_personal: "Xoá dữ liệu cá nhân",
};
const actionLabel = (a: string) => ACTIONS[a] ?? a;

function Json({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === "") return <p className="text-muted-foreground">—</p>;
  return <pre className="max-h-80 overflow-auto rounded-lg bg-muted/50 p-3 text-xs">{JSON.stringify(value, null, 2)}</pre>;
}

export default function ActionLogsPage() {
  const [open, setOpen] = useState<ActionLog | null>(null);
  const navigate = useNavigate();
  return (
    <>
      <ResourcePage<ActionLog>
        title="Nhật ký thao tác"
        description="Ai đã làm gì, lúc nào"
        resource={api.actionLogs}
        searchPlaceholder="Tìm hành động, bảng, ghi chú…"
        filters={[
          { name: "actor", label: "Người thao tác", resource: api.members, optionLabel: (m: { full_name: string; username: string }) => m.full_name || m.username },
          { name: "action", label: "Hành động", options: Object.entries(ACTIONS).map(([value, label]) => ({ value, label })) },
        ]}
        columns={[
          { key: "created_at", header: "Thời gian", sortable: true, render: (l) => dateTime(l.created_at) },
          { key: "actor", header: "Người thao tác", render: (l) => l.actor_label ?? "—" },
          { key: "action", header: "Hành động", render: (l) => <span className="font-medium">{actionLabel(l.action)}</span> },
          { key: "target_collection", header: "Đối tượng", render: (l) => `${l.target_collection}${l.target_record ? ` #${l.target_record}` : ""}` },
          { key: "note", header: "Ghi chú", className: "max-w-sm truncate" },
        ]}
        headerActions={
          <Button variant="secondary" icon={<LuTrash2 className="size-4" />} onClick={() => navigate("/nhat-ky/da-xoa")}>
            Đã xoá
          </Button>
        }
        onRowClick={setOpen}
      />
      {open && (
        <Modal open onClose={() => setOpen(null)} title={`${actionLabel(open.action)} — ${dateTime(open.created_at)}`} size="xl">
          <div className="grid gap-4 text-sm md:grid-cols-2">
            <div><p className="mb-1 font-semibold">Trước</p><Json value={open.before} /></div>
            <div><p className="mb-1 font-semibold">Sau</p><Json value={open.after} /></div>
          </div>
          {open.note && <p className="mt-3 text-sm text-muted-foreground">{open.note}</p>}
        </Modal>
      )}
    </>
  );
}
