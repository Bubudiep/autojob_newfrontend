import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LuClock } from "react-icons/lu";

import { http } from "@/api";
import { Badge, Card, ErrorBox, Input, Modal, Spinner } from "@/components/ui";
import { number } from "@/lib/format";

type Row = {
  worker: number;
  full_name: string;
  employee_code: string;
  factory_name: string;
  recruiter_id: string;
  recruiter_name: string;
  source: "attendance" | "salary";
  round_no: number;
  hours: number;
};
type Group = { recruiter_id: string; recruiter_name: string; recruiter_type: "partner" | "internal" | "unassigned"; hours: number; workers: number };
type Stats = { month: string; rows: Row[]; groups: Group[]; total_hours: number };

const TYPE_LABEL = { partner: "Đối tác", internal: "Nội bộ", unassigned: "Chưa gắn" } as const;

/** Thống kê giờ công tháng theo người tuyển (như HourStatsDashboard của bản gốc). Staff chỉ thấy người mình tuyển. */
export function HourStatsCard() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [open, setOpen] = useState<Group | null>(null);
  const q = useQuery({ queryKey: ["hour-stats", month], queryFn: () => http<Stats>("/api/hour-stats/", { query: { month } }) });
  const rows = open ? q.data?.rows.filter((r) => (r.recruiter_id || "") === open.recruiter_id) ?? [] : [];

  return (
    <Card glass className="mt-6 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold"><LuClock className="size-4 text-brand-600" /> Giờ công theo người tuyển</h2>
        <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-40" />
      </div>
      {q.isLoading && <Spinner />}
      <ErrorBox error={q.error} />
      {q.data && (
        q.data.rows.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có check công / lương tháng {month}.</p>
        ) : (
          <>
            <p className="mb-2 text-sm text-slate-600">
              {q.data.rows.length} người lao động · <b>{number(q.data.total_hours)}</b> giờ · {q.data.groups.length} người tuyển
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {q.data.groups.map((g) => (
                <button key={g.recruiter_id || "none"} onClick={() => setOpen(g)}
                  className="rounded-lg border border-slate-200 p-3 text-left transition hover:border-brand-300">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{g.recruiter_name}</span>
                    <Badge tone={g.recruiter_type === "partner" ? "blue" : "slate"}>{TYPE_LABEL[g.recruiter_type]}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{g.workers} NLĐ · {number(g.hours)} giờ</p>
                </button>
              ))}
            </div>
          </>
        )
      )}
      {open && (
        <Modal open onClose={() => setOpen(null)} title={`${open.recruiter_name} — tháng ${month}`} size="lg">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500"><tr><th className="py-1">Người lao động</th><th>Mã NV</th><th>Nhà máy</th><th>Nguồn</th><th className="text-right">Giờ</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.worker} className="border-t border-slate-100">
                  <td className="py-1.5 font-medium">{r.full_name}</td>
                  <td>{r.employee_code}</td>
                  <td>{r.factory_name}</td>
                  <td className="text-xs text-slate-500">{r.source === "attendance" ? "Check công" : "Check lương"} · đợt {r.round_no}</td>
                  <td className="text-right tabular-nums">{number(r.hours)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Modal>
      )}
    </Card>
  );
}
