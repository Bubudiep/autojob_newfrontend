import { useQuery } from "@tanstack/react-query";
import { LuCalendarClock, LuCheck, LuPackage } from "react-icons/lu";

import { api, type PlanInfo, type PlanUsage } from "@/api";
import { Badge, Card, ErrorBox, Spinner } from "@/components/ui";
import { cn } from "@/lib/cn";
import { bytes, date, money, number } from "@/lib/format";

const LIMIT_ROWS: { key: keyof PlanInfo; label: string; bytes?: boolean }[] = [
  { key: "max_users", label: "Tài khoản" },
  { key: "max_workers", label: "Người lao động" },
  { key: "max_factories", label: "Nhà máy" },
  { key: "max_partners", label: "Nhà chính / đối tác" },
  { key: "max_storage_bytes", label: "Dung lượng", bytes: true },
];

const price = (n: number) => (n ? `${money(n)} / tháng` : "Miễn phí / liên hệ");

function fmt(value: number | null | undefined, isBytes?: boolean) {
  if (value === null || value === undefined) return "Không giới hạn";
  return isBytes ? bytes(value) : number(value);
}

function Meter({ u }: { u: PlanUsage }) {
  const isBytes = u.unit === "bytes";
  const pct = u.limit ? Math.min(100, (u.used / u.limit) * 100) : 0;
  const tone = !u.limit ? "bg-brand-500" : pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-brand-500";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-slate-600">{u.label}</span>
        <span className="font-medium tabular-nums text-slate-900">
          {isBytes ? bytes(u.used) : number(u.used)}
          <span className="font-normal text-slate-500"> / {fmt(u.limit, isBytes)}</span>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className={cn("h-full rounded-full", tone)} style={{ width: u.limit ? `${Math.max(pct, u.used ? 2 : 0)}%` : "0%" }} />
      </div>
      {u.limit !== null && u.used >= u.limit && (
        <div className="mt-1 text-2xs text-red-600">
          {u.used > u.limit ? "Đã vượt hạn mức của gói — liên hệ nhà cung cấp để nâng gói." : "Đã đạt hạn mức của gói."}
        </div>
      )}
    </div>
  );
}

function Expiry({ expiresAt, expired, daysLeft }: { expiresAt: string | null; expired: boolean; daysLeft: number | null }) {
  if (!expiresAt) return <Badge tone="green">Không thời hạn</Badge>;
  if (expired) return <Badge tone="red">Đã hết hạn {date(expiresAt)}</Badge>;
  if (daysLeft !== null && daysLeft <= 14) return <Badge tone="amber">Còn {daysLeft} ngày · hết hạn {date(expiresAt)}</Badge>;
  return <Badge tone="blue">Hết hạn {date(expiresAt)}</Badge>;
}

/** Tab "Gói dịch vụ" trong Cài đặt công ty: gói đang dùng, hạn dùng, mức đã dùng và bảng so sánh các gói. */
export function PlanCard() {
  const q = useQuery({ queryKey: ["settings", "plan"], queryFn: api.settings.plan });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorBox error={q.error} />;
  const d = q.data;

  return (
    <div className="max-w-4xl space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
              <LuPackage className="size-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500">Gói đang dùng</div>
              <div className="text-lg font-semibold text-slate-900">{d.plan?.name ?? "Chưa gán gói"}</div>
              {d.plan && (
                <div className="text-sm text-slate-600">
                  {price(d.plan.price_per_month)}
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 text-sm">
            <Expiry expiresAt={d.plan_expires_at} expired={d.plan_expired} daysLeft={d.days_left} />
            {d.plan_started_at && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <LuCalendarClock className="size-3.5" /> Bắt đầu {date(d.plan_started_at)}
              </span>
            )}
          </div>
        </div>
        {d.plan?.description && <p className="mt-3 text-sm text-slate-600">{d.plan.description}</p>}
        {d.plan_expired && (
          <div className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            Gói đã hết hạn. Liên hệ nhà cung cấp để gia hạn.
          </div>
        )}
      </Card>

      <Card className="p-4">
        <h3 className="text-sm font-semibold text-slate-900">Mức sử dụng</h3>
        <p className="mb-4 text-xs text-slate-500">Hạn mức đã tính cả phần nâng riêng cho công ty (nếu có).</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {d.usage.map((u) => <Meter key={u.key} u={u} />)}
        </div>
      </Card>

      {d.plans.length > 0 && (
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-900">Các gói dịch vụ</h3>
          <p className="mb-4 text-xs text-slate-500">Muốn đổi / nâng gói, liên hệ nhà cung cấp phần mềm.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {d.plans.map((p) => {
              const current = p.id === d.plan?.id;
              return (
                <div key={p.id} className={cn("rounded-lg border p-3", current ? "border-brand-500 ring-1 ring-brand-500" : "border-slate-200")}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{p.name}</span>
                    {current && <Badge tone="indigo">Đang dùng</Badge>}
                  </div>
                  <div className="mt-0.5 text-sm text-slate-600">
                    {price(p.price_per_month)}
                  </div>
                  <dl className="mt-3 space-y-1 text-xs">
                    {LIMIT_ROWS.map((r) => (
                      <div key={r.key} className="flex justify-between gap-2">
                        <dt className="text-slate-500">{r.label}</dt>
                        <dd className="font-medium tabular-nums text-slate-800">{fmt(p[r.key] as number | null, r.bytes)}</dd>
                      </div>
                    ))}
                  </dl>
                  {p.features.length > 0 && (
                    <ul className="mt-3 space-y-1 text-xs text-slate-600">
                      {p.features.map((f) => (
                        <li key={f} className="flex gap-1.5"><LuCheck className="mt-px size-3.5 shrink-0 text-green-600" />{f}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
