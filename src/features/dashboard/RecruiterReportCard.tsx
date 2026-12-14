import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LuArrowRightLeft, LuFactory, LuRotateCcw, LuUserPlus } from "react-icons/lu";
import { Link } from "react-router";

import { http } from "@/api";
import { Modal, Stat } from "@/components/ui";
import { date } from "@/lib/format";

type Kind = "working" | "new" | "transferred" | "returned";
type Row = {
  id: number;
  worker: number;
  full_name: string;
  employee_code: string;
  factory: string;
  previous_factory: string;
  join_date: string;
  leave_date: string | null;
};
type Report =
  | { is_recruiter: false }
  | { is_recruiter: true; month: string; counts: Record<Kind, number>; rows: Record<Kind, Row[]> | null };

const KINDS: { kind: Kind; label: string; hint: string; icon: React.ReactNode }[] = [
  { kind: "working", label: "Đang đi làm", hint: "Tính đến hôm nay", icon: <LuFactory /> },
  { kind: "new", label: "Người mới", hint: "Lần đầu đi làm", icon: <LuUserPlus /> },
  { kind: "transferred", label: "Chuyển công ty", hint: "Sang công ty chưa từng làm", icon: <LuArrowRightLeft /> },
  { kind: "returned", label: "Đi làm lại", hint: "Về công ty từng làm", icon: <LuRotateCcw /> },
];

/** Báo cáo tháng này của người tuyển. Chưa từng tuyển ai thì không hiện. */
export function RecruiterReportCard() {
  const [open, setOpen] = useState<Kind | null>(null);
  const q = useQuery({ queryKey: ["dashboard-my-report"], queryFn: () => http<Report>("/api/dashboard/my-report/") });
  if (!q.data?.is_recruiter) return null;
  const { month, counts, rows } = q.data;
  const [y, m] = month.split("-");
  const current = KINDS.find((k) => k.kind === open);

  return (
    <section className="mb-6" data-ui="RecruiterReport">
      <h2 className="font-semibold text-foreground">Báo cáo của bạn</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        Người lao động do bạn tuyển, tháng {m}/{y}
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {KINDS.map((k) => (
          <button
            key={k.kind}
            type="button"
            disabled={!rows || !counts[k.kind]}
            onClick={() => setOpen(k.kind)}
            className="min-w-0 text-left enabled:cursor-pointer"
          >
            <Stat label={k.label} value={counts[k.kind]} hint={k.hint} icon={k.icon} />
          </button>
        ))}
      </div>
      {current && rows && (
        <Modal open onClose={() => setOpen(null)} title={`${current.label} (${rows[current.kind].length})`} size="lg">
          <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-auto">
            {rows[current.kind].map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <Link to={`/lao-dong/${r.worker}`} className="font-medium text-brand-700 hover:underline">
                    {r.full_name || "Thiếu thông tin"}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {current.kind === "transferred" ? `${r.previous_factory} → ${r.factory}` : r.factory}
                    {r.employee_code && ` · ${r.employee_code}`}
                  </p>
                </div>
                <div className="shrink-0 text-right text-xs text-muted-foreground">
                  <p>Vào {date(r.join_date)}</p>
                  {r.leave_date && <p>Nghỉ {date(r.leave_date)}</p>}
                </div>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </section>
  );
}
