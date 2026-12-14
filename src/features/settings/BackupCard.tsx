import { useMutation } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { LuDatabaseBackup, LuDownload, LuShieldCheck, LuUpload } from "react-icons/lu";

import { api, type RestoreResult } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { Button, Card, ErrorBox, Field, Input } from "@/components/ui";

const MIN_PASSWORD = 4;

/** Tên bảng backend → tên dễ đọc khi báo kết quả khôi phục. */
const MODEL_LABELS: Record<string, string> = {
  "accounts.User": "Tài khoản",
  "accounts.Profile": "Hồ sơ tài khoản",
  "companies.CompanyFile": "File",
  "workforce.Worker": "Người lao động",
  "workforce.CccdVersion": "CCCD",
  "workforce.Factory": "Nhà máy",
  "workforce.EmploymentHistory": "Lịch sử đi làm",
  "payroll.Advance": "Tạm ứng",
  "payroll.SalaryHold": "Giữ lương",
  "payroll.AttendanceRecord": "Chấm công",
  "approvals.ApprovalRequest": "Yêu cầu phê duyệt",
  "chat.ChatMessage": "Tin nhắn",
};

/**
 * Sao lưu / khôi phục dữ liệu công ty — chủ công ty + quản trị công ty.
 * Khôi phục chỉ bù lại bản ghi / file đã bị xoá (không sửa, không xoá dữ liệu đang có).
 */
export function BackupCard() {
  const { me } = useAuth();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const exportMut = useMutation({
    mutationFn: () => api.backup.export(pw, `autojob-${me?.company?.code ?? "backup"}.ajbak`),
    onSuccess: () => {
      setPw("");
      setPw2("");
    },
  });

  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rpw, setRpw] = useState("");
  const [preview, setPreview] = useState<RestoreResult | null>(null);
  const [done, setDone] = useState<RestoreResult | null>(null);
  const check = useMutation({
    mutationFn: () => api.backup.restore(file!, rpw, true),
    onSuccess: (r) => {
      setPreview(r);
      setDone(null);
    },
  });
  const restore = useMutation({
    mutationFn: () => api.backup.restore(file!, rpw, false),
    onSuccess: (r) => {
      setDone(r);
      setPreview(null);
    },
  });

  const pwError =
    pw && pw.length < MIN_PASSWORD ? `Tối thiểu ${MIN_PASSWORD} ký tự` : pw2 && pw !== pw2 ? "Hai mật khẩu chưa khớp" : "";

  function doExport(e: FormEvent) {
    e.preventDefault();
    if (!pwError && pw && pw === pw2) exportMut.mutate();
  }

  function doCheck(e: FormEvent) {
    e.preventDefault();
    if (file && rpw) check.mutate();
  }

  return (
    <Card className="mt-4 p-4">
      <div className="mb-3 flex items-start gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600">
          <LuDatabaseBackup className="size-4" />
        </span>
        <div>
          <h2 className="font-semibold">Sao lưu &amp; khôi phục dữ liệu</h2>
          <p className="text-xs text-slate-500">
            Chỉ chủ công ty và quản trị công ty thấy mục này; mọi lần xuất / khôi phục đều ghi vào nhật ký thao tác. File backup chứa toàn bộ dữ liệu (kể cả CCCD, ảnh, ngân hàng) và được mã hoá bằng
            mật khẩu bạn đặt — <b>mất mật khẩu là không khôi phục được</b>.
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Xuất */}
        <form onSubmit={doExport} className="space-y-2.5 rounded-lg border border-slate-200 p-3">
          <h3 className="text-sm font-semibold">1. Xuất backup</h3>
          <Field label="Mật khẩu backup" hint={`Tối thiểu ${MIN_PASSWORD} ký tự, lưu ở nơi an toàn`}>
            <Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          </Field>
          <Field label="Nhập lại mật khẩu" error={pwError || undefined}>
            <Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </Field>
          <ErrorBox error={exportMut.error} />
          {exportMut.isSuccess && <p className="text-xs text-[#1f845a]">Đã tải file backup về máy.</p>}
          <Button
            type="submit"
            icon={<LuDownload className="size-4" />}
            loading={exportMut.isPending}
            disabled={!pw || pw !== pw2 || !!pwError}
          >
            Xuất dữ liệu backup
          </Button>
        </form>

        {/* Khôi phục */}
        <form onSubmit={doCheck} className="space-y-2.5 rounded-lg border border-slate-200 p-3">
          <h3 className="text-sm font-semibold">2. Khôi phục dữ liệu bị xoá</h3>
          <p className="text-xs text-slate-500">
            Chỉ tạo lại những gì có trong backup mà hiện đã bị xoá. Dữ liệu đang có và dữ liệu mới nhập sau khi backup được
            giữ nguyên.
          </p>
          <input
            ref={fileInput}
            type="file"
            accept=".ajbak"
            hidden
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setPreview(null);
              setDone(null);
              e.target.value = "";
            }}
          />
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" icon={<LuUpload className="size-4" />} onClick={() => fileInput.current?.click()}>
              Chọn file .ajbak
            </Button>
            <span className="min-w-0 truncate text-xs text-slate-600">{file?.name ?? "Chưa chọn file"}</span>
          </div>
          <Field label="Mật khẩu backup">
            <Input type="password" autoComplete="off" value={rpw} onChange={(e) => setRpw(e.target.value)} />
          </Field>
          <ErrorBox error={check.error || restore.error} />
          <Button type="submit" variant="secondary" icon={<LuShieldCheck className="size-4" />} loading={check.isPending} disabled={!file || !rpw}>
            Kiểm tra file
          </Button>

          {preview && (
            <div className="space-y-2 rounded-md bg-slate-50 p-2.5 text-xs">
              <RestoreSummary r={preview} />
              {preview.created_total + preview.files_restored > 0 ? (
                <Button
                  type="button"
                  variant="danger"
                  loading={restore.isPending}
                  onClick={() => confirm(`Khôi phục ${preview.created_total} bản ghi và ${preview.files_restored} file đã bị xoá?`) && restore.mutate()}
                >
                  Khôi phục ngay
                </Button>
              ) : (
                <p className="text-slate-600">Không có gì cần khôi phục — dữ liệu hiện tại đã đủ so với backup.</p>
              )}
            </div>
          )}
          {done && (
            <div className="rounded-md bg-[#dcfff1] p-2.5 text-xs text-[#164b35]">
              <p className="mb-1 font-semibold">Đã khôi phục xong. Tải lại trang để thấy dữ liệu.</p>
              <RestoreSummary r={done} />
            </div>
          )}
        </form>
      </div>
    </Card>
  );
}

function RestoreSummary({ r }: { r: RestoreResult }) {
  const rows = Object.entries(r.created).sort((a, b) => b[1] - a[1]);
  return (
    <div className="space-y-1">
      {r.backup_created_at && <p className="text-slate-500">Backup lúc {new Date(r.backup_created_at).toLocaleString("vi-VN")}</p>}
      <p>
        {r.dry_run ? "Sẽ tạo lại" : "Đã tạo lại"} <b>{r.created_total}</b> bản ghi · <b>{r.files_restored}</b> file ·{" "}
        {r.existing} bản ghi đang có (giữ nguyên)
      </p>
      {rows.length > 0 && (
        <ul className="grid grid-cols-2 gap-x-3">
          {rows.map(([k, n]) => (
            <li key={k} className="flex justify-between">
              <span className="truncate text-slate-600">{MODEL_LABELS[k] ?? k}</span>
              <span className="tabular-nums">{n}</span>
            </li>
          ))}
        </ul>
      )}
      {r.skipped > 0 && (
        <p className="text-[#a54800]">
          {r.skipped} bản ghi không tạo lại được (trùng với dữ liệu mới, vd tên đăng nhập đã có người dùng).
        </p>
      )}
    </div>
  );
}
