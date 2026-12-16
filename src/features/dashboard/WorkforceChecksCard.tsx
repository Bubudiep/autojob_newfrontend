import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { LuFileUser, LuIdCard, LuImage } from "react-icons/lu";

import { http } from "@/api";
import { Badge, Card, ErrorBox, Modal, Spinner } from "@/components/ui";
import { date } from "@/lib/format";

type Detail = {
  id: number;
  worker: number;
  full_name: string;
  employee_code: string;
  factory: string;
  join_date: string;
  leave_date: string | null;
  recruiter?: string;
  has_images?: boolean;
};
type CccdGroup = { cccd: string; full_name: string; count: number; factory_count: number; details: Detail[] };
type CodeGroup = { employee_code: string; count: number; factory_count: number; details: Detail[] };
type Day = { date: string; total: number; completed: number; rate: number | null; items: Detail[] };
type Checks = { cccd_duplicates: CccdGroup[]; employee_code_duplicates: CodeGroup[]; cccd_completion: Day[] };

function DetailTable({ rows, showImages }: { rows: Detail[]; showImages?: boolean }) {
  return (
    <div className="max-h-[60vh] overflow-auto rounded-lg border border-slate-200">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-slate-50 text-left text-xs">
          <tr>
            <th className="px-3 py-2">Họ tên</th>
            <th className="px-3 py-2">Mã NV</th>
            <th className="px-3 py-2">Nhà máy</th>
            <th className="px-3 py-2">{showImages ? "Người tuyển" : "Vào / nghỉ"}</th>
            {showImages && <th className="px-3 py-2">Ảnh CCCD</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id} className="border-t border-slate-100">
              <td className="px-3 py-1.5">
                <Link to={`/lao-dong/${d.worker}`} className="text-brand-700 hover:underline">
                  {d.full_name}
                </Link>
              </td>
              <td className="px-3 py-1.5">{d.employee_code}</td>
              <td className="px-3 py-1.5">{d.factory}</td>
              <td className="px-3 py-1.5 text-xs">
                {showImages ? d.recruiter : `${date(d.join_date)} → ${d.leave_date ? date(d.leave_date) : "đang làm"}`}
              </td>
              {showImages && (
                <td className="px-3 py-1.5">
                  <Badge tone={d.has_images ? "green" : "amber"}>{d.has_images ? "Đã có" : "Chưa có"}</Badge>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Section({ icon, title, hint, children }: { icon: React.ReactNode; title: string; hint: string; children: React.ReactNode }) {
  return (
    <Card glass className="p-4">
      <div className="mb-3 flex items-start gap-2">
        <span className="mt-0.5 text-brand-600">{icon}</span>
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-xs text-slate-500">{hint}</p>
        </div>
      </div>
      {children}
    </Card>
  );
}

/** AJ-501: các kiểm tra lực lượng lao động (bản gốc OtherDashboard). */
export function WorkforceChecksCard() {
  const [month, setMonth] = useState<"current" | "previous">("current");
  const [open, setOpen] = useState<{ title: string; rows: Detail[]; images?: boolean } | null>(null);
  const q = useQuery({
    queryKey: ["dashboard-workforce", month],
    queryFn: () => http<Checks>("/api/dashboard/workforce/", { query: { month } }),
  });

  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorBox error={q.error} />;
  const data = q.data;
  if (!data) return null;

  return (
    <>
      <h2 className="mb-3 mt-7 font-semibold text-foreground">Kiểm tra lao động</h2>
      <div className="grid gap-4 xl:grid-cols-3">
        <Section icon={<LuImage className="size-4" />} title="Ảnh CCCD 7 ngày gần đây" hint="Lịch sử vào làm trong ngày đã có đủ 2 mặt CCCD">
          <div className="grid grid-cols-7 gap-1">
            {data.cccd_completion.map((d) => (
              <button
                key={d.date}
                type="button"
                disabled={!d.total}
                onClick={() => setOpen({ title: `Ảnh CCCD ngày ${date(d.date)}`, rows: d.items, images: true })}
                className="rounded-md border border-slate-200 p-1.5 text-center enabled:hover:border-brand-300 disabled:opacity-60"
              >
                <div className="text-2xs text-slate-500">{date(d.date).slice(0, 5)}</div>
                <div className={`text-sm font-bold tabular-nums ${d.rate === null ? "text-slate-400" : d.rate >= 100 ? "text-emerald-600" : "text-amber-600"}`}>
                  {d.rate === null ? "—" : `${Math.round(d.rate)}%`}
                </div>
                <div className="text-2xs text-slate-500">
                  {d.completed}/{d.total}
                </div>
              </button>
            ))}
          </div>
        </Section>

        <Section icon={<LuIdCard className="size-4" />} title="1 CCCD làm ở nhiều nhà máy" hint="Lịch sử đi làm giao với tháng đang chọn">
          <div className="mb-2 flex gap-1">
            {(["current", "previous"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonth(m)}
                className={`rounded-full border px-2.5 py-0.5 text-xs ${month === m ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-600"}`}
              >
                {m === "current" ? "Tháng này" : "Tháng trước"}
              </button>
            ))}
          </div>
          {data.cccd_duplicates.length === 0 ? (
            <p className="text-sm text-slate-500">Không có CCCD làm ở nhiều nhà máy.</p>
          ) : (
            <ul className="max-h-60 divide-y divide-slate-100 overflow-auto">
              {data.cccd_duplicates.map((g) => (
                <li key={g.cccd}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-2 py-1.5 text-left text-sm hover:text-brand-700"
                    onClick={() => setOpen({ title: `CCCD ${g.cccd}`, rows: g.details })}
                  >
                    <span className="min-w-0 truncate">
                      {g.full_name} <span className="font-mono text-xs text-slate-500">{g.cccd}</span>
                    </span>
                    <Badge tone="amber">{g.factory_count} nhà máy</Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section icon={<LuFileUser className="size-4" />} title="Mã NV trùng" hint="Lịch sử đang làm hoặc nghỉ trong 90 ngày">
          {data.employee_code_duplicates.length === 0 ? (
            <p className="text-sm text-slate-500">Không phát hiện mã NV trùng.</p>
          ) : (
            <ul className="max-h-60 divide-y divide-slate-100 overflow-auto">
              {data.employee_code_duplicates.map((g) => (
                <li key={g.employee_code}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-2 py-1.5 text-left text-sm hover:text-brand-700"
                    onClick={() => setOpen({ title: `Mã NV ${g.employee_code}`, rows: g.details })}
                  >
                    <span className="font-medium">{g.employee_code}</span>
                    <Badge tone="amber">
                      {g.count} lượt · {g.factory_count} nhà máy
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ""} size="xl">
        {open && <DetailTable rows={open.rows} showImages={open.images} />}
      </Modal>
    </>
  );
}
