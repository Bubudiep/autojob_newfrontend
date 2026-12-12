import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LuDownload, LuFileSpreadsheet, LuUpload } from "react-icons/lu";

import { downloadFile, http } from "@/api";
import { Badge, Button, Card, EmptyState, ErrorBox, Input, PageHeader, Select, Spinner, Tabs } from "@/components/ui";
import { cn } from "@/lib/cn";
import { number } from "@/lib/format";

type Factory = { id: number; name: string };
type HourRow = {
  rank: number;
  history_uid: string;
  employee_code: string;
  worker_name: string;
  factory_name: string;
  status: "working" | "left" | "unknown";
  regular_hours: number;
  overtime_hours: number;
  total_hours: number;
};
type SeniorityRow = {
  rank: number;
  history_uid: string;
  employee_code: string;
  worker_name: string;
  factory_name: string;
  join_date: string;
  seniority_days: number;
};
type ImportRow = {
  row: number;
  history_uid: string;
  employee_code: string;
  worker_name: string;
  factory: string;
  month: string;
  regular_hours: number;
  overtime_hours: number;
  action: "create" | "update";
  previous: { regular_hours: number; overtime_hours: number } | null;
};
type ImportResult = { rows: ImportRow[]; errors: { row: number; reason: string }[]; created: number; updated: number; committed: boolean };

const monthAgo = (n: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 7);
};

function Th({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return <th className={cn("px-3 py-2 text-xs font-semibold text-slate-600", right ? "text-right" : "text-left")}>{children}</th>;
}
function Td({ children, right, className }: { children: React.ReactNode; right?: boolean; className?: string }) {
  return <td className={cn("px-3 py-2", right && "text-right tabular-nums", className)}>{children}</td>;
}

function Medal({ rank }: { rank: number }) {
  const tone = rank === 1 ? "bg-amber-100 text-amber-700" : rank === 2 ? "bg-slate-200 text-slate-700" : rank === 3 ? "bg-orange-100 text-orange-700" : "text-slate-500";
  return <span className={cn("inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold", tone)}>{rank}</span>;
}

function useFactories() {
  return useQuery({
    queryKey: ["rankings", "factories"],
    queryFn: () => http<{ rows: unknown[]; factories: Factory[] }>("/api/rankings/", { query: { view: "seniority" } }),
    select: (d) => d.factories,
  });
}

function HoursTab() {
  const factories = useFactories();
  const [f, setF] = useState({ month_from: monthAgo(2), month_to: monthAgo(0), factory: "", employee_code: "", worker_name: "", status: "all", metric: "both" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const q = useQuery({ queryKey: ["rankings", "hours", f], queryFn: () => http<{ rows: HourRow[] }>("/api/rankings/", { query: { view: "hours", ...f } }) });

  return (
    <>
      <Card className="mb-3 grid grid-cols-2 gap-2 p-3 md:grid-cols-4 xl:grid-cols-7">
        <Input type="month" value={f.month_from} onChange={set("month_from")} aria-label="Từ tháng" />
        <Input type="month" value={f.month_to} onChange={set("month_to")} aria-label="Đến tháng" />
        <Select value={f.factory} onChange={set("factory")}>
          <option value="">Mọi nhà máy</option>
          {factories.data?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </Select>
        <Input value={f.employee_code} onChange={set("employee_code")} placeholder="Mã NV" />
        <Input value={f.worker_name} onChange={set("worker_name")} placeholder="Họ tên" />
        <Select value={f.status} onChange={set("status")}>
          <option value="all">Mọi trạng thái</option>
          <option value="working">Đang làm</option>
          <option value="left">Đã nghỉ</option>
        </Select>
        <Select value={f.metric} onChange={set("metric")}>
          <option value="both">Xếp theo tổng giờ</option>
          <option value="hc">Xếp theo giờ HC</option>
          <option value="tc">Xếp theo giờ TC</option>
        </Select>
      </Card>
      {q.isLoading ? <Spinner /> : q.error ? <ErrorBox error={q.error} /> : !q.data?.rows.length ? (
        <EmptyState title="Chưa có giờ công trong khoảng tháng này" description="Nhập file giờ công tháng ở tab Nhập Excel." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50"><tr><Th>#</Th><Th>Người lao động</Th><Th>Mã NV</Th><Th>Nhà máy</Th><Th>Trạng thái</Th><Th right>Giờ HC</Th><Th right>Giờ TC</Th><Th right>Tổng</Th></tr></thead>
            <tbody>
              {q.data.rows.map((r) => (
                <tr key={r.history_uid} className="border-t border-slate-100">
                  <Td><Medal rank={r.rank} /></Td>
                  <Td className="font-medium">{r.worker_name || "—"}<div className="text-xs text-slate-400">{r.history_uid}</div></Td>
                  <Td>{r.employee_code}</Td>
                  <Td>{r.factory_name}</Td>
                  <Td>{r.status === "working" ? <Badge tone="green">Đang làm</Badge> : r.status === "left" ? <Badge>Đã nghỉ</Badge> : "—"}</Td>
                  <Td right>{number(r.regular_hours)}</Td>
                  <Td right>{number(r.overtime_hours)}</Td>
                  <Td right className="font-semibold">{number(r.total_hours)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}

function SeniorityTab() {
  const factories = useFactories();
  const [f, setF] = useState({ factory: "", join_from: "", join_to: "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const q = useQuery({ queryKey: ["rankings", "seniority", f], queryFn: () => http<{ rows: SeniorityRow[] }>("/api/rankings/", { query: { view: "seniority", ...f } }) });
  return (
    <>
      <Card className="mb-3 grid grid-cols-1 gap-2 p-3 sm:grid-cols-3">
        <Select value={f.factory} onChange={set("factory")}>
          <option value="">Mọi nhà máy</option>
          {factories.data?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </Select>
        <Input type="date" value={f.join_from} onChange={set("join_from")} aria-label="Vào làm từ" />
        <Input type="date" value={f.join_to} onChange={set("join_to")} aria-label="Vào làm đến" />
      </Card>
      <p className="mb-2 text-xs text-slate-500">Người đang làm (lần đi làm mới nhất, không qua đối tác). Thâm niên = số ngày cộng dồn trước đó + số ngày của lần này.</p>
      {q.isLoading ? <Spinner /> : q.error ? <ErrorBox error={q.error} /> : !q.data?.rows.length ? (
        <EmptyState title="Không có người đang làm phù hợp" />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50"><tr><Th>#</Th><Th>Người lao động</Th><Th>Mã NV</Th><Th>Nhà máy</Th><Th>Ngày vào</Th><Th right>Thâm niên</Th></tr></thead>
            <tbody>
              {q.data.rows.map((r) => (
                <tr key={r.history_uid} className="border-t border-slate-100">
                  <Td><Medal rank={r.rank} /></Td>
                  <Td className="font-medium">{r.worker_name || "—"}<div className="text-xs text-slate-400">{r.history_uid}</div></Td>
                  <Td>{r.employee_code}</Td>
                  <Td>{r.factory_name}</Td>
                  <Td>{r.join_date.split("-").reverse().join("/")}</Td>
                  <Td right className="font-semibold">{number(r.seniority_days)} ngày</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}

function ImportTab() {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const run = useMutation({
    mutationFn: ({ f, action }: { f: File; action: "preview" | "commit" }) => {
      const fd = new FormData();
      fd.append("file", f);
      fd.append("action", action);
      return http<ImportResult>("/api/rankings/import/", { method: "POST", body: fd });
    },
    onSuccess: (data) => {
      setResult(data);
      if (data.committed) qc.invalidateQueries({ queryKey: ["rankings"] });
    },
  });
  const template = useMutation({ mutationFn: () => downloadFile("/api/rankings/template/", "mau_gio_cong_thang.xlsx") });

  return (
    <Card className="p-4">
      <div className="mb-2 flex items-center gap-2"><LuFileSpreadsheet className="size-5 text-brand-600" /><h3 className="font-semibold">Nhập giờ công theo tháng</h3></div>
      <p className="mb-3 text-sm text-slate-600">
        Cột bắt buộc: <b>UID lịch sử</b>, <b>Mã NV</b>, <b>Tháng</b>, <b>Số giờ HC</b>, <b>Số giờ TC</b>. Mã NV phải khớp với lịch sử đi làm.
        Tháng đã có số liệu sẽ được cập nhật. Xem trước rồi mới ghi.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={<LuDownload className="size-4" />} loading={template.isPending} onClick={() => template.mutate()}>File mẫu</Button>
        <Button icon={<LuUpload className="size-4" />} loading={run.isPending && run.variables?.action === "preview"} onClick={() => input.current?.click()}>
          Chọn file & xem trước
        </Button>
        {file && result && !result.committed && result.rows.length > 0 && (
          <Button variant="success" loading={run.isPending && run.variables?.action === "commit"} onClick={() => run.mutate({ f: file, action: "commit" })}>
            Ghi {result.rows.length} dòng
          </Button>
        )}
        <input ref={input} type="file" accept=".xlsx,.xlsm" className="hidden" onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) { setFile(f); setResult(null); run.mutate({ f, action: "preview" }); }
        }} />
      </div>
      {run.error && <div className="mt-3"><ErrorBox error={run.error} /></div>}
      {template.error && <div className="mt-3"><ErrorBox error={template.error} /></div>}
      {result && (
        <div className="mt-4 space-y-3 text-sm">
          <p className={cn("font-medium", result.committed ? "text-green-700" : "text-slate-700")}>
            {result.committed ? "Đã ghi" : "Xem trước"}: {result.created} dòng mới, {result.updated} dòng cập nhật
            {result.errors.length > 0 && <span className="text-red-600"> · {result.errors.length} dòng lỗi</span>}
          </p>
          {result.errors.length > 0 && (
            <ul className="max-h-40 overflow-auto rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700">
              {result.errors.map((e, i) => <li key={i}>Dòng {e.row}: {e.reason}</li>)}
            </ul>
          )}
          {result.rows.length > 0 && (
            <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-50"><tr><Th>Dòng</Th><Th>UID lịch sử</Th><Th>Người lao động</Th><Th>Tháng</Th><Th right>HC</Th><Th right>TC</Th><Th>Thao tác</Th></tr></thead>
                <tbody>
                  {result.rows.map((r) => (
                    <tr key={r.row} className="border-t border-slate-100">
                      <Td>{r.row}</Td><Td>{r.history_uid}</Td><Td>{r.worker_name}</Td><Td>{r.month}</Td>
                      <Td right>{number(r.regular_hours)}</Td><Td right>{number(r.overtime_hours)}</Td>
                      <Td>{r.action === "create" ? <Badge tone="green">Mới</Badge> : <Badge tone="amber">Cập nhật (cũ {number(r.previous?.regular_hours ?? 0)} / {number(r.previous?.overtime_hours ?? 0)})</Badge>}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

type Tab = "hours" | "seniority" | "import";

export default function RankingsPage() {
  const [tab, setTab] = useState<Tab>("hours");
  return (
    <div>
      <PageHeader title="Xếp hạng giờ công" description="Giờ HC / TC theo tháng và thâm niên của người lao động" />
      <Tabs value={tab} onChange={setTab} items={[{ value: "hours", label: "Giờ công" }, { value: "seniority", label: "Thâm niên" }, { value: "import", label: "Nhập Excel" }]} />
      {tab === "hours" && <HoursTab />}
      {tab === "seniority" && <SeniorityTab />}
      {tab === "import" && <ImportTab />}
    </div>
  );
}
