import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LuShieldX } from "react-icons/lu";

import { http, type Worker } from "@/api";
import { Button, ErrorBox, Input, Modal, Textarea } from "@/components/ui";

type Summary = { cccd_versions: number; images: number; histories: number; account_locked: boolean };

/** AJ-604: quản trị xoá dữ liệu cá nhân của NLĐ theo yêu cầu (Nghị định 13/2023). Không khôi phục được. */
export function ErasePersonalDataButton({ worker }: { worker: Worker }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [reason, setReason] = useState("");
  const [done, setDone] = useState<Summary | null>(null);

  const erase = useMutation({
    mutationFn: () =>
      http<Summary>(`/api/workers/${worker.id}/erase-personal-data/`, { method: "POST", body: { confirm, reason } }),
    onSuccess: (data) => {
      setDone(data);
      qc.invalidateQueries();
    },
  });
  const close = () => {
    setOpen(false);
    setConfirm("");
    setReason("");
    setDone(null);
    erase.reset();
  };

  return (
    <>
      <Button variant="danger" icon={<LuShieldX />} onClick={() => setOpen(true)}>
        Xoá dữ liệu cá nhân
      </Button>
      <Modal
        open={open}
        onClose={close}
        title="Xoá dữ liệu cá nhân"
        footer={
          done ? (
            <Button onClick={close}>Đóng</Button>
          ) : (
            <>
              <Button variant="ghost" onClick={close}>
                Huỷ
              </Button>
              <Button
                variant="danger"
                disabled={confirm.trim() !== worker.full_name.trim() || !reason.trim()}
                loading={erase.isPending}
                onClick={() => erase.mutate()}
              >
                Xoá vĩnh viễn
              </Button>
            </>
          )
        }
      >
        {done ? (
          <div className="space-y-1 text-sm">
            <p className="font-semibold text-emerald-700">Đã xoá dữ liệu cá nhân.</p>
            <p>Phiên bản CCCD: {done.cccd_versions} · ảnh: {done.images} · lịch sử đi làm đã ẩn thông tin: {done.histories}</p>
            {done.account_locked && <p>Tài khoản đăng nhập của người này đã bị khoá.</p>}
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            <p className="rounded-lg bg-red-50 p-3 text-red-800">
              Xoá trắng họ tên, SĐT, CCCD, ngày sinh, địa chỉ, ngân hàng; xoá hẳn ảnh CCCD (không vào mục Đã xoá) và khoá
              tài khoản. Số liệu công, lương, tạm ứng được giữ lại theo mã UID <b>{worker.uid || "—"}</b>.{" "}
              <b>Không khôi phục được.</b>
            </p>
            <label className="block">
              <span className="mb-1 block text-slate-600">
                Gõ lại họ tên <b>{worker.full_name}</b> để xác nhận
              </span>
              <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1 block text-slate-600">Lý do</span>
              <Textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="vd: NLĐ gửi yêu cầu xoá dữ liệu ngày 12/12/2026"
              />
            </label>
            {erase.error && <ErrorBox error={erase.error} />}
          </div>
        )}
      </Modal>
    </>
  );
}
