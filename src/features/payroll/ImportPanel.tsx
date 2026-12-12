import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LuDownload, LuFileSpreadsheet, LuUpload } from "react-icons/lu";

import { ApiError, downloadFile, http } from "@/api";
import { Button, Card, ErrorBox, Input } from "@/components/ui";

type Kind = "attendance" | "salary";
type Unmatched = { reason: string; uid: string; employee_code: string; factory: string; date?: string; start_date?: string };
type Result = {
  batch: number | null;
  month: string | null;
  round_no: number | null;
  total_rows: number;
  matched_workers: number;
  unmatched: Unmatched[];
  detail?: string;
};

const thisMonth = () => new Date().toISOString().slice(0, 7);
const LABEL: Record<Kind, string> = { attendance: "check công", salary: "check lương" };

function UnmatchedTable({ rows }: { rows: Unmatched[] }) {
  if (!rows.length) return null;
  return (
    <div className="mt-3">
      <p className="mb-1 text-sm font-semibold text-amber-700">{rows.length} dòng chưa khớp được người lao động — sửa trong file rồi nhập lại các dòng này</p>
      <div className="max-h-64 overflow-auto rounded-lg border border-slate-200">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-slate-50 text-left">
            <tr>
              <th className="px-2 py-1">UID</th>
              <th className="px-2 py-1">Mã nhân viên</th>
              <th className="px-2 py-1">Nhà máy</th>
              <th className="px-2 py-1">Ngày</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-slate-100">
                <td className="px-2 py-1">{r.uid || "—"}</td>
                <td className="px-2 py-1">{r.employee_code || "—"}</td>
                <td className="px-2 py-1">{r.factory || "—"}</td>
                <td className="px-2 py-1">{r.date || r.start_date || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Nhập file Excel check công / lương (chỉ quản trị). Server đọc file, khớp người, tạo đợt mới của tháng. */
export function ImportPanel({ kind }: { kind: Kind }) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [month, setMonth] = useState(thisMonth());
  const [note, setNote] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const upload = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("month", month);
      fd.append("note", note);
      return http<Result>(`/api/imports/${kind}/`, { method: "POST", body: fd });
    },
    onMutate: () => setResult(null),
    onSuccess: (data) => {
      setResult(data);
      setNote("");
      const prefix = kind === "attendance" ? "attendance" : "salary";
      qc.invalidateQueries({ queryKey: [`${prefix}-batches`] });
      qc.invalidateQueries({ queryKey: [`${prefix}-items`] });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.data && typeof error.data === "object" && "unmatched" in error.data) {
        setResult(error.data as Result);
      }
    },
  });
  const template = useMutation({ mutationFn: () => downloadFile(`/api/imports/${kind}/template/?month=${month}`, `mau_${kind}_${month}.xlsx`) });

  return (
    <Card className="mb-4 p-4">
      <div className="mb-3 flex items-center gap-2">
        <LuFileSpreadsheet className="size-5 text-brand-600" />
        <h3 className="font-semibold">Nhập {LABEL[kind]} từ Excel</h3>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm">
          <span className="mb-1 block text-slate-600">Tháng</span>
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-40" />
        </label>
        <label className="min-w-48 flex-1 text-sm">
          <span className="mb-1 block text-slate-600">Ghi chú đợt</span>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="vd: Bảng công nhà máy gửi lần 2" />
        </label>
        <Button variant="secondary" icon={<LuDownload className="size-4" />} loading={template.isPending} onClick={() => template.mutate()}>
          File mẫu
        </Button>
        <Button icon={<LuUpload className="size-4" />} loading={upload.isPending} disabled={!month} onClick={() => input.current?.click()}>
          Chọn file & nhập
        </Button>
        <input
          ref={input}
          type="file"
          accept=".xlsx,.xlsm"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) upload.mutate(file);
          }}
        />
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Khớp người lao động theo cột <b>Mã tài khoản (UID)</b>, hoặc <b>Mã nhân viên + Nhà máy</b>.
        {kind === "salary" && <> Cột <b>HC_…</b> là giờ theo hệ số, <b>PC_…</b> phụ cấp, <b>KT_…</b> khấu trừ.</>}
        {" "}Mỗi lần nhập tạo một đợt mới của tháng.
      </p>
      {upload.error && !result && <div className="mt-3"><ErrorBox error={upload.error} /></div>}
      {template.error && <div className="mt-3"><ErrorBox error={template.error} /></div>}
      {result && (
        <div className="mt-3 text-sm">
          {result.batch ? (
            <p className="font-medium text-green-700">
              Đã nhập đợt {result.round_no} tháng {result.month}: {result.matched_workers} người lao động, {result.total_rows} dòng.
            </p>
          ) : (
            <p className="font-medium text-red-700">{result.detail ?? "Không nhập được."}</p>
          )}
          <UnmatchedTable rows={result.unmatched} />
        </div>
      )}
    </Card>
  );
}
