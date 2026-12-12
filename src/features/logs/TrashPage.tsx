import { useState } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LuRotateCcw, LuScrollText, LuTrash2 } from "react-icons/lu";

import { api, type DeletedRecord, type ID } from "@/api";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { Badge, Button, ErrorBox, Modal, Spinner } from "@/components/ui";
import { dateTime } from "@/lib/format";

/** Tên hiển thị của resource (khớp key ở backend/apps/api/resources.py). */
export const COLLECTION_LABELS: Record<string, string> = {
  workers: "Người lao động",
  "cccd-versions": "CCCD",
  factories: "Nhà máy",
  "factory-managers": "Quản lý nhà máy",
  "recruitment-entities": "Nhà chính / pháp nhân",
  "recruitment-areas": "Khu vực tuyển",
  "employment-histories": "Lịch sử đi làm",
  "attendance-records": "Chấm công",
  "attendance-batches": "Đợt chấm công",
  "attendance-items": "Dòng chấm công",
  "salary-batches": "Đợt lương",
  "salary-items": "Dòng lương",
  advances: "Tạm ứng",
  "salary-holds": "Giữ lương",
  "approval-requests": "Phiếu phê duyệt",
  "approval-responses": "Ý kiến phê duyệt",
  complaints: "Khiếu nại",
  recruitments: "Tin tuyển dụng",
  guides: "Hướng dẫn",
  "guide-documents": "Tài liệu hướng dẫn",
  "transport-contacts": "Liên hệ xe",
  "chat-rooms": "Phòng chat",
  "chat-room-members": "Thành viên phòng chat",
  "chat-join-requests": "Yêu cầu vào phòng",
  "chat-messages": "Tin nhắn",
  "notebook-categories": "Danh mục sổ tay",
  "notebook-entries": "Sổ tay",
  "work-progress-tabs": "Bảng tiến độ",
  "work-progress-statuses": "Cột tiến độ",
  "work-progress-tasks": "Việc",
  files: "Tài liệu",
};
const label = (key: string) => COLLECTION_LABELS[key] ?? key;

function Value({ v }: { v: unknown }) {
  if (v === null || v === undefined || v === "") return <span className="text-slate-400">—</span>;
  if (typeof v === "boolean") return <>{v ? "Có" : "Không"}</>;
  if (typeof v === "object") return <code className="break-all text-xs">{JSON.stringify(v)}</code>;
  return <span className="break-words">{String(v)}</span>;
}

function Detail({ id, onClose }: { id: ID; onClose: () => void }) {
  const { data, isLoading, error } = useQuery({ queryKey: ["trash", "item", id], queryFn: () => api.trash.get(id) });
  const [raw, setRaw] = useState(false);
  const main = data?.snapshot?.find((o) => o.model === data.model_label && String(o.pk) === data.object_pk);
  const related = new Map<string, number>();
  for (const o of data?.snapshot ?? []) if (o !== main) related.set(o.model, (related.get(o.model) ?? 0) + 1);

  return (
    <Modal open onClose={onClose} size="xl" title={data ? `${label(data.collection)} #${data.object_pk}` : "Đang tải…"}>
      {isLoading && <Spinner />}
      {error && <ErrorBox error={error} />}
      {data && (
        <div className="space-y-4 text-sm">
          <p className="text-slate-600">
            Xoá lúc <b>{dateTime(data.created_at)}</b> bởi <b>{data.deleted_by_label ?? "—"}</b>
            {data.deleted_by_role && ` (${data.deleted_by_role})`}
            {data.restored_at && <> · đã khôi phục lúc <b>{dateTime(data.restored_at)}</b> bởi <b>{data.restored_by_label ?? "—"}</b></>}
          </p>
          {main && (
            <div className="overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-left">
                <tbody>
                  {Object.entries(main.fields).map(([k, v]) => (
                    <tr key={k} className="border-b border-slate-100 last:border-0">
                      <th className="w-48 bg-slate-50 px-3 py-1.5 align-top font-medium text-slate-600">{k}</th>
                      <td className="px-3 py-1.5"><Value v={v} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {related.size > 0 && (
            <div>
              <p className="mb-1 font-semibold">Dữ liệu xoá kèm (sẽ khôi phục cùng)</p>
              <div className="flex flex-wrap gap-1.5">
                {[...related].map(([m, n]) => <Badge key={m}>{m} × {n}</Badge>)}
              </div>
            </div>
          )}
          {!!data.nulled?.length && (
            <p className="text-slate-600">{data.nulled.length} liên kết ở dữ liệu khác đã bị bỏ trống — khôi phục sẽ gắn lại.</p>
          )}
          {data.files.length > 0 && (
            <p className="text-slate-600">{data.files.length} file trên máy chủ được giữ lại tới khi xoá vĩnh viễn.</p>
          )}
          <button className="text-xs font-medium text-brand-700 hover:underline" onClick={() => setRaw((r) => !r)}>
            {raw ? "Ẩn" : "Xem"} dữ liệu gốc (JSON)
          </button>
          {raw && <pre className="max-h-80 overflow-auto rounded-lg bg-muted/50 p-3 text-xs">{JSON.stringify(data.snapshot, null, 2)}</pre>}
        </div>
      )}
    </Modal>
  );
}

export default function TrashPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState<ID | null>(null);
  const restore = useMutation({
    mutationFn: (id: ID) => api.trash.restore(id),
    onSuccess: () => qc.invalidateQueries(), // dữ liệu khôi phục có thể thuộc nhiều màn hình
  });
  const purge = useMutation({
    mutationFn: (id: ID) => api.trash.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["trash"] }),
  });

  return (
    <>
      <ResourcePage<DeletedRecord>
        title="Đã xoá"
        description="Mọi dữ liệu bị xoá nằm ở đây để quản trị kiểm tra, khôi phục hoặc xoá vĩnh viễn. Nhân viên không xem được."
        resource={api.trash}
        searchPlaceholder="Tìm theo tên, mã bản ghi…"
        filters={[
          { name: "collection", label: "Loại dữ liệu", options: Object.entries(COLLECTION_LABELS).map(([value, l]) => ({ value, label: l })) },
          { name: "restored", label: "Trạng thái", options: [{ value: "0", label: "Chưa khôi phục" }, { value: "1", label: "Đã khôi phục" }] },
          { name: "deleted_by", label: "Người xoá", resource: api.members, optionLabel: (m: { full_name: string; username: string }) => m.full_name || m.username },
        ]}
        headerActions={
          <Button variant="secondary" icon={<LuScrollText className="size-4" />} onClick={() => navigate("/nhat-ky")}>
            Nhật ký thao tác
          </Button>
        }
        columns={[
          { key: "created_at", header: "Xoá lúc", sortable: true, render: (r) => dateTime(r.created_at) },
          { key: "collection", header: "Loại", render: (r) => label(r.collection) },
          { key: "title", header: "Bản ghi", className: "max-w-xs truncate", render: (r) => <span className="font-medium">{r.title || `#${r.object_pk}`}</span> },
          { key: "related_count", header: "Xoá kèm", render: (r) => (r.related_count ? `${r.related_count} bản ghi` : "—") },
          { key: "deleted_by", header: "Người xoá", render: (r) => r.deleted_by_label ?? "—" },
          {
            key: "restored_at",
            header: "Trạng thái",
            render: (r) => (r.restored_at ? <Badge tone="green">Đã khôi phục</Badge> : <Badge tone="amber">Trong mục đã xoá</Badge>),
          },
        ]}
        onRowClick={(r) => setOpen(r.id)}
        rowActions={(r) => (
          <>
            {!r.restored_at && (
              <Button size="sm" variant="secondary" icon={<LuRotateCcw className="size-3.5" />}
                loading={restore.isPending && restore.variables === r.id}
                onClick={() => confirm(`Khôi phục "${r.title || r.object_pk}"${r.related_count ? ` và ${r.related_count} bản ghi xoá kèm` : ""}?`) && restore.mutate(r.id)}>
                Khôi phục
              </Button>
            )}
            <Button size="sm" variant="ghost" className="text-destructive" icon={<LuTrash2 className="size-3.5" />}
              loading={purge.isPending && purge.variables === r.id}
              onClick={() => confirm(r.restored_at ? "Bỏ bản ghi này khỏi danh sách?" : "Xoá VĨNH VIỄN? Không thể khôi phục lại, file đính kèm cũng bị xoá.") && purge.mutate(r.id)}>
              {r.restored_at ? "Bỏ khỏi danh sách" : "Xoá vĩnh viễn"}
            </Button>
          </>
        )}
        emptyText="Chưa có dữ liệu nào bị xoá."
      />
      {(restore.error || purge.error) && (
        <div className="mt-2"><ErrorBox error={restore.error ?? purge.error} /></div>
      )}
      {open !== null && <Detail id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
