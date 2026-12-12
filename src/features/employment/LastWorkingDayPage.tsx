import { useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import { LuArrowLeft, LuDownload, LuSearch, LuUpload } from "react-icons/lu";

import { http, postDownload } from "@/api";
import { Button, Card, EmptyState, ErrorBox, PageHeader, Select } from "@/components/ui";
import { date } from "@/lib/format";

type Layout = "vertical" | "horizontal-single" | "horizontal-multi";
type Inspect = { sheets: string[]; sheet: string; total_rows: number; preview: unknown[][] };
type Row = { employee_code: string; employee_name: string; last_working_day: string | null };
type Result = { results: Row[]; total: number; found: number; empty: number };

const LAYOUTS: { value: Layout; label: string; hint: string }[] = [
  { value: "vertical", label: "Dọc", hint: "Mỗi dòng 1 ngày: cột Mã NV, cột Ngày, cột Số giờ" },
  { value: "horizontal-single", label: "Ngang – 1 dòng/người", hint: "Mỗi dòng 1 người, các cột ngày nằm ngang" },
  { value: "horizontal-multi", label: "Ngang – nhiều dòng/người", hint: "Như trên, dòng sau để trống Mã NV là cùng người" },
];

/** Tên cột kiểu Excel: 0 → A, 26 → AA. */
function colName(i: number) {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

const show = (v: unknown) => (v === null || v === undefined ? "" : String(v));

export default function LastWorkingDayPage() {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<Inspect | null>(null);
  const [layout, setLayout] = useState<Layout>("vertical");
  const [map, setMap] = useState<Record<string, string>>({ header_row: "0", employee_code_column: "0" });
  const [result, setResult] = useState<Result | null>(null);

  const form = (action: string, extra: Record<string, string> = {}) => {
    const fd = new FormData();
    fd.append("file", file as File);
    fd.append("action", action);
    Object.entries(extra).forEach(([k, v]) => v !== "" && fd.append(k, v));
    return fd;
  };
  const params = () => ({ sheet: info?.sheet ?? "", layout, ...map });

  const inspect = useMutation({
    mutationFn: (args: { file: File; sheet?: string }) => {
      const fd = new FormData();
      fd.append("file", args.file);
      fd.append("action", "inspect");
      if (args.sheet) fd.append("sheet", args.sheet);
      return http<Inspect>("/api/tools/last-working-day/", { method: "POST", body: fd });
    },
    onSuccess: (data) => {
      setInfo(data);
      setResult(null);
    },
  });
  const process = useMutation({
    mutationFn: () => http<Result>("/api/tools/last-working-day/", { method: "POST", body: form("process", params()) }),
    onSuccess: setResult,
  });
  const exportFile = useMutation({
    mutationFn: () => postDownload("/api/tools/last-working-day/", form("export", params()), "Ngay_cong_cuoi.xlsx"),
  });

  const width = useMemo(() => Math.max(0, ...(info?.preview ?? []).map((r) => r.length)), [info]);
  const headerRow = Number(map.header_row ?? 0);
  const columns = Array.from({ length: width }, (_, i) => ({
    value: String(i),
    label: `${colName(i)}${show(info?.preview[headerRow]?.[i]) ? ` – ${show(info?.preview[headerRow]?.[i])}` : ""}`,
  }));
  const vertical = layout === "vertical";
  const required = ["employee_code_column", ...(vertical ? ["date_column", "hours_column"] : ["date_start_column", "date_end_column"])];
  const ready = !!info && required.every((k) => (map[k] ?? "") !== "");
  const set = (k: string, v: string) => {
    setMap((m) => ({ ...m, [k]: v }));
    setResult(null);
  };

  const colSelect = (key: string, label: string, optional = false) => (
    <label className="text-sm" key={key}>
      <span className="mb-1 block text-slate-600">{label}</span>
      <Select value={map[key] ?? ""} onChange={(e) => set(key, e.target.value)} className="w-full">
        <option value="">{optional ? "(không có)" : "Chọn cột…"}</option>
        {columns.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </Select>
    </label>
  );

  return (
    <div>
      <PageHeader
        title="Tìm ngày công cuối"
        description="Đọc bảng công Excel của nhà máy, tìm ngày cuối cùng có giờ công của từng người. Không lưu dữ liệu."
        actions={
          <Link to="/lich-su-di-lam">
            <Button variant="ghost" icon={<LuArrowLeft />}>
              Lịch sử đi làm
            </Button>
          </Link>
        }
      />

      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={input}
            type="file"
            accept=".xlsx,.xlsm"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              setFile(f);
              setInfo(null);
              setResult(null);
              inspect.mutate({ file: f });
            }}
          />
          <Button icon={<LuUpload />} loading={inspect.isPending} onClick={() => input.current?.click()}>
            {file ? "Chọn file khác" : "Chọn file bảng công"}
          </Button>
          {file && <span className="text-sm text-slate-600">{file.name}</span>}
          {info && info.sheets.length > 1 && (
            <Select
              value={info.sheet}
              className="w-48"
              onChange={(e) => file && inspect.mutate({ file, sheet: e.target.value })}
            >
              {info.sheets.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          )}
          {info && <span className="text-xs text-slate-500">{info.total_rows.toLocaleString("vi-VN")} dòng</span>}
        </div>
        {inspect.error && <div className="mt-3"><ErrorBox error={inspect.error} /></div>}
      </Card>

      {info && (
        <Card className="mb-4 p-4">
          <h3 className="mb-3 font-semibold">Cấu trúc bảng</h3>
          <div className="mb-3 flex flex-wrap gap-2">
            {LAYOUTS.map((l) => (
              <button
                key={l.value}
                type="button"
                title={l.hint}
                onClick={() => {
                  setLayout(l.value);
                  setResult(null);
                }}
                className={`rounded-lg border px-3 py-1.5 text-sm ${layout === l.value ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <p className="mb-3 text-xs text-slate-500">{LAYOUTS.find((l) => l.value === layout)?.hint}</p>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <label className="text-sm">
              <span className="mb-1 block text-slate-600">Dòng tiêu đề</span>
              <Select value={map.header_row ?? "0"} onChange={(e) => set("header_row", e.target.value)} className="w-full">
                {info.preview.map((_, i) => (
                  <option key={i} value={i}>
                    Dòng {i + 1}
                  </option>
                ))}
              </Select>
            </label>
            {colSelect("employee_code_column", "Cột Mã NV")}
            {colSelect("employee_name_column", "Cột Họ tên", true)}
            {vertical
              ? [colSelect("date_column", "Cột Ngày"), colSelect("hours_column", "Cột Số giờ")]
              : [colSelect("date_start_column", "Cột ngày đầu"), colSelect("date_end_column", "Cột ngày cuối")]}
          </div>

          <div className="mt-3 max-h-72 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-slate-50">
                <tr>
                  <th className="px-2 py-1 text-slate-400">#</th>
                  {Array.from({ length: width }, (_, i) => (
                    <th key={i} className="px-2 py-1 text-left font-medium text-slate-500">
                      {colName(i)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {info.preview.map((r, i) => (
                  <tr key={i} className={`border-t border-slate-100 ${i === headerRow ? "bg-amber-50 font-semibold" : ""}`}>
                    <td className="px-2 py-1 text-slate-400">{i + 1}</td>
                    {Array.from({ length: width }, (_, j) => (
                      <td key={j} className="whitespace-nowrap px-2 py-1">
                        {show(r[j])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button icon={<LuSearch />} disabled={!ready} loading={process.isPending} onClick={() => process.mutate()}>
              Tìm ngày công cuối
            </Button>
            <Button
              variant="secondary"
              icon={<LuDownload />}
              disabled={!ready}
              loading={exportFile.isPending}
              onClick={() => exportFile.mutate()}
            >
              Xuất Excel
            </Button>
          </div>
          {(process.error || exportFile.error) && <div className="mt-3"><ErrorBox error={process.error ?? exportFile.error} /></div>}
        </Card>
      )}

      {result && (
        <Card className="p-4">
          <div className="mb-3 flex flex-wrap gap-4 text-sm">
            <span>
              Tổng: <b>{result.total}</b>
            </span>
            <span className="text-emerald-700">
              Có ngày công: <b>{result.found}</b>
            </span>
            <span className="text-amber-700">
              Không có công: <b>{result.empty}</b>
            </span>
          </div>
          {result.results.length === 0 ? (
            <EmptyState title="Không có dữ liệu" />
          ) : (
            <div className="max-h-[60vh] overflow-auto rounded-lg border border-slate-200">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-left">
                  <tr>
                    <th className="px-3 py-2">Mã NV</th>
                    <th className="px-3 py-2">Họ tên</th>
                    <th className="px-3 py-2">Ngày công cuối</th>
                  </tr>
                </thead>
                <tbody>
                  {result.results.map((r) => (
                    <tr key={r.employee_code} className="border-t border-slate-100">
                      <td className="px-3 py-1.5">{r.employee_code}</td>
                      <td className="px-3 py-1.5">{r.employee_name || "—"}</td>
                      <td className="px-3 py-1.5">
                        {r.last_working_day ? date(r.last_working_day) : <span className="text-amber-600">Không có công</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
