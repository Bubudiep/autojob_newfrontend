import { useRef, type ChangeEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LuCamera, LuDownload, LuImagePlus, LuTrash2 } from "react-icons/lu";

import { api, downloadFile, http, useList, type CccdVersion, type Worker } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { Badge, Button, Card, ErrorBox, Spinner } from "@/components/ui";
import { date } from "@/lib/format";
import { prepareUpload } from "@/lib/image";

import { SecureImage } from "./CccdImage";

type Side = "front" | "back";
const SIDE_LABEL: Record<Side, string> = { front: "Mặt trước", back: "Mặt sau" };
const digits = (v?: string | null) => (v ?? "").replace(/\D/g, "");

function Slot({ worker, version, side, editable }: { worker: Worker; version?: CccdVersion; side: Side; editable: boolean }) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const fileId = version ? (side === "front" ? version.front_image : version.back_image) : null;
  const done = () => qc.invalidateQueries({ queryKey: [api.cccdVersions.key] });
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("side", side);
      fd.append("file", await prepareUpload(file));
      return http(`/api/workers/${worker.id}/cccd-image/`, { method: "POST", body: fd });
    },
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: () => http(`/api/workers/${worker.id}/cccd-image/?side=${side}`, { method: "DELETE" }),
    onSuccess: done,
  });
  const busy = upload.isPending || remove.isPending;
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) upload.mutate(f);
  };

  return (
    <div className="space-y-2">
      <div className="text-xs font-medium text-muted-foreground">{SIDE_LABEL[side]}</div>
      <SecureImage fileId={fileId ?? null} alt={SIDE_LABEL[side]} />
      <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
      {/* capture: điện thoại mở thẳng camera sau thay vì thư viện ảnh */}
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
      <div className="flex flex-wrap gap-2">
        {editable && (
          <Button size="sm" className="desktop:hidden" icon={<LuCamera />} loading={upload.isPending} disabled={busy} onClick={() => camera.current?.click()}>
            Chụp ảnh
          </Button>
        )}
        {editable && (
          <Button size="sm" variant="secondary" icon={<LuImagePlus />} loading={upload.isPending} disabled={busy} onClick={() => input.current?.click()}>
            {fileId ? "Đổi ảnh" : "Thêm ảnh"}
          </Button>
        )}
        {fileId && (
          <Button
            size="sm"
            variant="ghost"
            icon={<LuDownload />}
            onClick={() => downloadFile(api.files.downloadPath(fileId), `${worker.full_name || "nld"}_${side === "front" ? "mat_truoc" : "mat_sau"}.jpg`)}
          >
            Tải về
          </Button>
        )}
        {editable && fileId && (
          <Button
            size="sm"
            variant="ghost"
            icon={<LuTrash2 />}
            loading={remove.isPending}
            disabled={busy}
            onClick={() => confirm(`Gỡ ảnh ${SIDE_LABEL[side].toLowerCase()}? Ảnh sẽ bị xoá hẳn.`) && remove.mutate()}
          >
            Gỡ
          </Button>
        )}
      </div>
      {(upload.error || remove.error) && <ErrorBox error={upload.error ?? remove.error} />}
    </div>
  );
}

/** AJ-203: ảnh CCCD theo số CCCD hiện tại (thêm / đổi / gỡ, như CccdManager bản gốc) + các phiên bản cũ. */
export function CccdTab({ worker }: { worker: Worker }) {
  const { isStaff } = useAuth();
  const versions = useList(api.cccdVersions, { worker: worker.id, page_size: 50, ordering: "-created_at" });
  if (versions.isLoading) return <Spinner />;
  if (versions.error) return <ErrorBox error={versions.error} />;
  const all = versions.data?.results ?? [];
  const number = digits(worker.cccd);
  const current = all.find((v) => digits(v.cccd_number) === number);
  const older = all.filter((v) => v !== current);
  const validNumber = number.length === 9 || number.length === 12;

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="font-medium">CCCD hiện tại: {worker.cccd || "—"}</span>
          {current?.is_current && <Badge tone="green">Đang dùng</Badge>}
          {current && <span className="ml-auto text-xs text-muted-foreground">Tạo {date(current.created_at)}</span>}
        </div>
        {!validNumber ? (
          <p className="text-sm text-amber-700">Nhập số CCCD (9 hoặc 12 chữ số) cho hồ sơ trước khi thêm ảnh.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Slot worker={worker} version={current} side="front" editable={isStaff} />
            <Slot worker={worker} version={current} side="back" editable={isStaff} />
          </div>
        )}
      </Card>

      {older.length > 0 && (
        <>
          <h3 className="text-sm font-medium text-muted-foreground">Phiên bản cũ ({older.length})</h3>
          {older.map((v) => (
            <Card key={v.id} className="p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="font-medium">{v.cccd_number}</span>
                {v.is_current && <Badge tone="green">Đang dùng</Badge>}
                <span className="ml-auto text-xs text-muted-foreground">{date(v.created_at)}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <SecureImage fileId={v.front_image} alt="Mặt trước" />
                <SecureImage fileId={v.back_image} alt="Mặt sau" />
              </div>
              {v.note && <p className="mt-2 text-sm text-muted-foreground">{v.note}</p>}
            </Card>
          ))}
        </>
      )}
    </div>
  );
}
