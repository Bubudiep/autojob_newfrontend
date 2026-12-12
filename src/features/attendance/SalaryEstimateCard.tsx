import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LuCalculator } from "react-icons/lu";

import { api, http } from "@/api";
import { RelationSelect } from "@/components/resource/RelationSelect";
import { Card, ErrorBox, Input, Spinner } from "@/components/ui";
import { date, money, number } from "@/lib/format";

type Estimate = {
  worker_name: string;
  period: { start: string; end: string; title: string; cutoff_day: number | null };
  lcb: number;
  hourly: number;
  buckets: { rate: number; hours: number; amount: number }[];
  wage: number;
  chuyen_can: number;
  full_attendance: boolean;
  doi_song: number;
  doi_song_days: number;
  tham_nien: number;
  allowance: number;
  total: number;
  days: number;
  hc_hours: number;
  ot_hours: number;
};

const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

function Line({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 text-sm">
      <span className="text-slate-600">
        {label}
        {hint && <span className="ml-1 text-xs text-slate-400">{hint}</span>}
      </span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

/** Lương ước tính theo chấm công tự ghi (AJ-306, server tính). NLĐ xem của mình; staff / quản trị chọn người. */
export function SalaryEstimateCard({ pickWorker = false, workerId }: { pickWorker?: boolean; workerId?: number }) {
  const [month, setMonth] = useState(thisMonth());
  const [picked, setWorker] = useState("");
  const worker = workerId ? String(workerId) : picked;
  const enabled = !pickWorker || !!worker;
  const withWorker = pickWorker || !!workerId;
  const q = useQuery({
    queryKey: ["salary-estimate", month, worker],
    queryFn: () => http<Estimate>("/api/salary-estimate/", { query: { month, ...(withWorker ? { worker } : {}) } }),
    enabled,
  });
  const e = q.data;

  return (
    <Card className="mb-4 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <LuCalculator className="size-5 text-brand-600" />
        <h3 className="mr-auto font-semibold">Lương ước tính</h3>
        {pickWorker && (
          <RelationSelect
            resource={api.workers}
            value={worker}
            onChange={setWorker}
            placeholder="Chọn người lao động…"
            className="w-56"
          />
        )}
        <Input type="month" value={month} onChange={(ev) => setMonth(ev.target.value || thisMonth())} className="w-40" />
      </div>
      {!enabled ? (
        <p className="text-sm text-slate-500">Chọn người lao động để xem lương ước tính theo giờ họ tự chấm.</p>
      ) : q.isLoading ? (
        <Spinner />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : e ? (
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <p className="text-sm font-medium">{e.period.title}</p>
            <p className="text-xs text-slate-500">
              {date(e.period.start)} – {date(e.period.end)}
              {e.period.cutoff_day ? ` · chốt công ngày ${e.period.cutoff_day}` : ""}
            </p>
            <p className="mt-3 text-2xl font-bold text-brand-700 tabular-nums">{money(e.total)}</p>
            <p className="text-xs text-slate-500">
              {e.days} ngày công · {number(e.hc_hours)}h HC · {number(e.ot_hours)}h OT
            </p>
            {!e.lcb && <p className="mt-2 text-xs text-amber-700">Chưa có lương cơ bản trong hồ sơ nên chưa tính được tiền giờ.</p>}
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold uppercase text-slate-500">Giờ theo hệ số</p>
            {e.buckets.filter((b) => b.hours > 0).length === 0 ? (
              <p className="text-sm text-slate-500">Chưa có giờ công trong kỳ.</p>
            ) : (
              e.buckets
                .filter((b) => b.hours > 0)
                .map((b) => <Line key={b.rate} label={`${b.rate}%`} hint={`${number(b.hours)}h`} value={money(b.amount)} />)
            )}
            <div className="mt-1 border-t border-slate-100 pt-1">
              <Line label="Tiền công" hint={`${money(e.hourly)}/giờ`} value={money(e.wage)} />
            </div>
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold uppercase text-slate-500">Phụ cấp</p>
            <Line label="Chuyên cần" hint={e.full_attendance ? "đủ công" : "thiếu công"} value={money(e.chuyen_can)} />
            <Line label="Đời sống" hint={`${e.doi_song_days} ngày`} value={money(e.doi_song)} />
            <Line label="Thâm niên" value={money(e.tham_nien)} />
            <div className="mt-1 border-t border-slate-100 pt-1">
              <Line label="Tổng phụ cấp" value={money(e.allowance)} />
            </div>
            <p className="mt-2 text-xs text-slate-400">Ước tính theo giờ tự chấm, lương thật theo bảng lương nhà máy.</p>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
