import { useState } from "react";

import { api, downloadFile, useList, useSave, type ApprovalRequest, type ID } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { Button, ErrorBox, Modal, Textarea } from "@/components/ui";
import { StatusBadge, statusOptions } from "@/components/ui/status";
import { dateTime, money } from "@/lib/format";

function Attachments({ ids }: { ids: ID[] }) {
  if (!ids.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {ids.map((id, i) => (
        <Button key={id} size="sm" variant="secondary" onClick={() => void downloadFile(api.files.downloadPath(id), `dinh-kem-${i + 1}`)}>
          Tệp {i + 1}
        </Button>
      ))}
    </div>
  );
}

function RequestDetail({ request, onClose }: { request: ApprovalRequest; onClose: () => void }) {
  const { me, isAdmin } = useAuth();
  const responses = useList(api.approvalResponses, { request: request.id, page_size: 100, ordering: "created_at" });
  const saveResponse = useSave(api.approvalResponses);
  const saveRequest = useSave(api.approvalRequests);
  const [note, setNote] = useState("");
  const canRespond = isAdmin && request.admins.includes(me?.id ?? -1) && request.status === "pending";

  async function respond(status: "approved" | "rejected") {
    await saveResponse.mutateAsync({
      data: { request: request.id, admin: me!.id, status, note, responded_at: new Date().toISOString() },
    });
    setNote("");
  }

  return (
    <Modal open onClose={onClose} title={request.title} size="lg">
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
          <StatusBadge value={request.status} />
          <span>Người tạo: {request.creator_label}</span>
          <span>{dateTime(request.created_at)}</span>
          {Number(request.amount) > 0 && <span className="font-medium text-foreground">{money(request.amount)}</span>}
        </div>
        <p className="whitespace-pre-wrap text-foreground">{request.content || "—"}</p>
        <Attachments ids={[...request.images, ...request.excel_files]} />

        <div>
          <h3 className="mb-2 font-semibold text-foreground">Ý kiến người duyệt</h3>
          {responses.data?.results.length ? (
            <ul className="space-y-2">
              {responses.data.results.map((r) => (
                <li key={r.id} className="rounded-lg bg-muted/50 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{r.admin_label}</span>
                    <StatusBadge value={r.status} />
                    <span className="ml-auto text-xs text-muted-foreground">{dateTime(r.responded_at ?? r.created_at)}</span>
                  </div>
                  {r.note && <p className="mt-1 text-muted-foreground">{r.note}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">Chưa có ý kiến.</p>
          )}
        </div>

        {canRespond && (
          <div className="space-y-2 border-t border-border pt-3">
            <ErrorBox error={saveResponse.error} />
            <Textarea placeholder="Ghi chú (tuỳ chọn)" value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="danger" loading={saveResponse.isPending} onClick={() => void respond("rejected")}>Từ chối</Button>
              <Button variant="success" loading={saveResponse.isPending} onClick={() => void respond("approved")}>Đồng ý</Button>
            </div>
          </div>
        )}
        {isAdmin && request.status !== "completed" && (
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            {(["approved", "rejected", "completed"] as const).map((s) => (
              <Button key={s} size="sm" variant="secondary" loading={saveRequest.isPending}
                onClick={() => saveRequest.mutate({ id: request.id, data: { status: s, ...(s === "completed" ? { completed_at: new Date().toISOString() } : {}) } })}>
                Đánh dấu: {statusOptions([s])[0].label}
              </Button>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function ApprovalsPage() {
  const { isStaff, isAdmin, me } = useAuth();
  const [open, setOpen] = useState<ApprovalRequest | null>(null);
  return (
    <>
      <ResourcePage<ApprovalRequest>
        title="Phê duyệt"
        description="Đề xuất chi, xin duyệt gửi quản trị — đính kèm ảnh / Excel"
        resource={api.approvalRequests}
        searchPlaceholder="Tìm theo tiêu đề…"
        filters={[{ name: "status", label: "Trạng thái", options: statusOptions(["pending", "approved", "rejected", "completed"]) }]}
        columns={[
          { key: "title", header: "Tiêu đề", render: (r) => <span className="font-medium text-foreground">{r.title}</span> },
          { key: "creator", header: "Người tạo", render: (r) => r.creator_label },
          { key: "amount", header: "Số tiền", render: (r) => (Number(r.amount) ? money(r.amount) : "—") },
          { key: "created_at", header: "Ngày tạo", sortable: true, render: (r) => dateTime(r.created_at) },
          { key: "status", header: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
        ]}
        fields={[
          { name: "title", label: "Tiêu đề", required: true, wide: true },
          { name: "amount", label: "Số tiền", type: "money" },
          { name: "content", label: "Nội dung", type: "textarea" },
        ]}
        canCreate={isStaff}
        canEdit={(r) => isAdmin || (r.creator === me?.id && r.status === "pending")}
        canDelete={isAdmin}
        createLabel="Tạo đề xuất"
        onRowClick={setOpen}
      />
      {open && <RequestDetail request={open} onClose={() => setOpen(null)} />}
    </>
  );
}
