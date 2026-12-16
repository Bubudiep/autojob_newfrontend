import { useQuery } from "@tanstack/react-query";
import { LuClipboardCheck, LuFactory, LuHandCoins, LuLandmark, LuPiggyBank, LuUserCheck, LuUsers } from "react-icons/lu";
import { Link } from "react-router";

import { api } from "@/api";
import { useWorkspace } from "@/apps/WorkspaceProvider";
import { useAuth } from "@/auth/AuthProvider";
import { Card, ErrorBox, PageHeader, Spinner, Stat } from "@/components/ui";

import { HourStatsCard } from "./HourStatsCard";
import { RecruiterReportCard } from "./RecruiterReportCard";
import { WorkforceChecksCard } from "./WorkforceChecksCard";

/** Người đang đăng nhập chưa khai ngân hàng trong hồ sơ → nhắc vào "Hồ sơ của tôi" để cài.
 *  NLĐ: hồ sơ lao động (công ty nhập) đã có STK thì coi như đủ, không nhắc. */
function BankInfoNotice({ workerBankSet }: { workerBankSet: boolean }) {
  const { me } = useAuth();
  if (!me || me.admin_mode || !me.role || workerBankSet) return null;
  const p = me.profile;
  const missing = [
    !p?.bank_name?.trim() && "ngân hàng",
    !p?.bank_account_number?.trim() && "số tài khoản",
    !p?.bank_account_name?.trim() && "chủ tài khoản",
  ].filter(Boolean) as string[];
  if (missing.length === 0) return null;
  return (
    <div data-ui="BankInfoNotice" className="mb-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
      <LuLandmark className="mt-0.5 size-5 shrink-0 text-amber-600" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold text-amber-900">Bạn chưa cài thông tin ngân hàng</div>
          <p className="text-amber-800">Còn thiếu {missing.join(", ")}. Cần có để nhận chuyển khoản (giữ lương, thanh toán…).</p>
        </div>
        <Link
          to="/ho-so#ngan-hang"
          className="inline-flex h-8 w-fit shrink-0 items-center rounded-md border border-amber-300 bg-white px-3 text-sm font-medium text-amber-900 hover:bg-amber-100"
        >
          Cài đặt ngay
        </Link>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { me, isStaff } = useAuth();
  const { apps, hasApp } = useWorkspace();
  const stats = useQuery({ queryKey: [api.dashboard.key], queryFn: api.dashboard.stats });
  // Truy cập nhanh = các app công ty đang dùng (theo cấu hình ở trang quản trị)
  const shortcuts = apps.filter((i) => i.to !== "/");

  return (
    <div>
      <PageHeader
        title={`Xin chào, ${me?.full_name || me?.username}`}
        description={me?.company?.name}
      />
      {stats.data && (
        <BankInfoNotice workerBankSet={stats.data.role === "worker" && !!stats.data.worker_bank_set} />
      )}
      {isStaff && hasApp("employment") && <RecruiterReportCard />}
      <ErrorBox error={stats.error} />
      {stats.isLoading && <Spinner />}

      {stats.data && stats.data.role !== "worker" && "workers_total" in stats.data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 max-sm:mobile:grid-cols-2">
            <Stat label="Người lao động" value={stats.data.workers_total} icon={<LuUsers className="size-4" />} />
            <Stat label="Chờ duyệt hồ sơ" value={stats.data.workers_pending} icon={<LuUserCheck className="size-4" />} />
            <Stat label="Đang đi làm" value={stats.data.working_total} icon={<LuFactory className="size-4" />} />
            <Stat label="Tạm ứng chờ duyệt" value={stats.data.advances_pending} icon={<LuHandCoins className="size-4" />} />
            <Stat label="Giữ lương đang mở" value={stats.data.salary_holds_open} icon={<LuPiggyBank className="size-4" />} />
            <Stat label="Phê duyệt chờ xử lý" value={stats.data.approvals_pending} icon={<LuClipboardCheck className="size-4" />} />
          </div>
          <Card glass className="mt-5 p-5">
            <h2 className="mb-4 font-semibold text-foreground">Lao động đang làm theo nhà máy</h2>
            {stats.data.working_by_factory.length === 0 && <p className="text-sm text-muted-foreground">Chưa có dữ liệu.</p>}
            <div className="space-y-2.5">
              {stats.data.working_by_factory.map((r) => {
                const max = stats.data && "working_by_factory" in stats.data ? stats.data.working_by_factory[0].total : 1;
                return (
                  <div key={r.factory__name} className="flex items-center gap-3 text-sm">
                    <span className="w-48 truncate text-muted-foreground">{r.factory__name}</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(r.total / max) * 100}%` }} />
                    </div>
                    <span className="w-10 text-right font-medium text-foreground">{r.total}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}

      {stats.data && stats.data.role === "worker" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Stat label="Nhà máy hiện tại" value={stats.data.current_factory ?? "Chưa đi làm"} icon={<LuFactory className="size-4" />} />
          <Stat label="Đơn tạm ứng đang chờ" value={stats.data.advances_pending} icon={<LuHandCoins className="size-4" />} />
        </div>
      )}

      {isStaff && <HourStatsCard />}
      {isStaff && hasApp("employment") && <WorkforceChecksCard />}

      <h2 className="mb-3 mt-7 font-semibold text-foreground">Truy cập nhanh</h2>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,7rem))] gap-2 max-sm:mobile:grid-cols-3 mobile:gap-3">
        {shortcuts.map((s) => (
          <Link
            key={s.key}
            to={s.to}
            title={s.description || undefined}
            className="group flex flex-col items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-3 text-center text-xs font-medium leading-tight text-slate-700 transition hover:border-brand-300 hover:text-brand-700 mobile:active:scale-[0.97]" data-ui="QuickLink"
          >
            <span className="grid size-8 place-items-center rounded-md bg-brand-50 text-brand-600 transition group-hover:bg-brand-100">
              <s.icon className="size-4" />
            </span>
            <span className="line-clamp-2">{s.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
