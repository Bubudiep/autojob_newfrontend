import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LuCheck, LuChevronDown, LuCopy, LuLoaderCircle, LuQrCode, LuRotateCcw, LuScanLine, LuSearch, LuSend, LuSmartphone, LuTriangleAlert, LuUndo2, LuX } from "react-icons/lu";

import { api, useList, useSave, type Advance, type ListParams } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import type { FilterOption, FormField } from "@/components/resource/types";
import { Badge, Button, ErrorBox, Modal } from "@/components/ui";
import { StatusBadge, statusOptions } from "@/components/ui/status";
import { cn } from "@/lib/cn";
import { date, dateTime, money } from "@/lib/format";
import { buildBankAppLink, lastBankApp, loadBankApps, mobileOs, rememberBankApp, type BankApp } from "@/lib/bankApps";
import { buildTransferDescription, buildVietQrUrl, DEFAULT_TRANSFER_DESCRIPTION_TEMPLATE, findBank, removeVietnameseTone } from "@/lib/vietqr";

const PAYOUT = [
  { value: "bank_transfer", label: "Chuyển khoản" },
  { value: "cash", label: "Tiền mặt" },
];

// Khớp nhãn trên bảng: "Đã duyệt" = đã duyệt nhưng chưa chi, "Đã chi" = đã duyệt và đã chi.
const STATUS_FILTER: FilterOption[] = [
  ...statusOptions(["pending", "recruiter_approved"]),
  ...statusOptions(["accepted"]).map((o) => ({ ...o, params: { status: "accepted", disbursed: false } })),
  { value: "disbursed", label: "Đã chi", params: { status: "accepted", disbursed: true } },
  ...statusOptions(["rejected"]),
];
// "Chưa thu hồi" chỉ tính đơn đã chi (đơn chưa chi thì chưa có gì để thu).
const RECOVERY_FILTER: FilterOption[] = [
  ...statusOptions(["none"]).map((o) => ({ ...o, params: { recovery_status: "none", disbursed: true } })),
  ...statusOptions(["recovered", "unrecoverable"]),
];

/**
 * Luồng tạm ứng (giữ như bản cũ): NLĐ / staff báo ứng → người tuyển duyệt (recruiter_approved)
 * → admin duyệt (accepted) / từ chối → giải ngân (disbursed) → thu hồi khi trả lương.
 */
export function AdvancesTable({ params, embedded = true }: { params?: ListParams; embedded?: boolean }) {
  const { isWorker, isStaff, isAdmin, me } = useAuth();
  const save = useSave(api.advances);
  const busy = (id: number) => save.isPending && save.variables?.id === id;
  const now = () => new Date().toISOString();
  const qc = useQueryClient();
  const [bulkBusy, setBulkBusy] = useState<"approve" | "recover" | null>(null);
  const [qr, setQr] = useState<{ advance: Advance; query: ListParams } | null>(null);
  const qrFor = qr?.advance ?? null;
  // Như bản cũ: payout trống = chuyển khoản; recovery trống = chưa thu hồi; staff xem được QR, chỉ admin đánh dấu đã chi.
  const canShowQr = (a: Advance) =>
    isStaff && a.status === "accepted" && !a.disbursed && a.payout_method !== "cash" && (a.recovery_status || "none") === "none";
  const disburse = (a: Advance, onDone?: () => void) =>
    save.mutate({ id: a.id, data: { disbursed: true, disbursed_at: now() } }, { onSuccess: onDone });

  // Hàng chờ chi theo đúng bộ lọc / thứ tự của bảng, gồm cả các trang khác (tối đa 500 đơn đầu, hết tầm thì Space chỉ đánh dấu rồi đóng); socket tự làm mới nên đơn người khác vừa chi sẽ rời hàng.
  const queue = useList(api.advances, { ...qr?.query, status: "accepted", disbursed: false, page_size: 500 }, { enabled: isAdmin && !!qr, staleTime: 0 });
  const queueRows = queue.data?.results.filter(canShowQr) ?? [];
  const at = queueRows.findIndex((a) => a.id === qrFor?.id);
  const nextQr = at >= 0 ? queueRows[at + 1] : undefined;
  const openQr = (advance: Advance, query: ListParams) => {
    save.reset();
    setQr({ advance, query });
  };

  // Admin duyệt cuối; staff chỉ duyệt bước người tuyển.
  const canApprove = (a: Advance) => (isAdmin ? a.status === "pending" || a.status === "recruiter_approved" : isStaff && a.status === "pending");
  const approveData = (): Partial<Advance> =>
    isAdmin ? { status: "accepted", resolved_at: now() } : { status: "recruiter_approved", recruiter: me?.id ?? null };
  const canRecover = (a: Advance) => isAdmin && a.disbursed && (a.recovery_status || "none") === "none";
  const recoverData: Partial<Advance> = { recovery_status: "recovered" };
  const runMany = async (kind: "approve" | "recover", rows: Advance[]) => {
    setBulkBusy(kind);
    const failed: string[] = [];
    for (const a of rows) {
      try {
        await api.advances.update(a.id, kind === "approve" ? approveData() : recoverData);
      } catch (e) {
        failed.push(`${a.worker_label || a.full_name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    await qc.invalidateQueries({ queryKey: [api.advances.key] });
    setBulkBusy(null);
    if (failed.length) {
      const verb = kind === "approve" ? "duyệt" : "thu hồi";
      alert(`Đã ${verb} ${rows.length - failed.length}/${rows.length} đơn. Không ${verb} được:\n${failed.join("\n")}`);
    }
  };

  const fields: FormField[] = [
    ...(isWorker ? [] : [{ name: "worker", label: "Người lao động", type: "relation" as const, resource: api.workers, required: true, only: "create" as const }]),
    { name: "amount", label: "Số tiền", type: "money", required: true },
    { name: "payout_method", label: "Hình thức nhận", type: "select", options: PAYOUT },
    { name: "reason", label: "Lý do", type: "textarea" },
    { name: "bank_name", label: "Ngân hàng" },
    { name: "bank_account_number", label: "Số tài khoản" },
    { name: "bank_account_name", label: "Chủ tài khoản" },
    ...(isStaff
      ? [
          { name: "recruiter_note", label: "Ghi chú người tuyển", type: "textarea" as const },
          ...(isAdmin
            ? [
                { name: "admin_note", label: "Ghi chú admin", type: "textarea" as const, only: "edit" as const },
                { name: "recovery_status", label: "Thu hồi", type: "select" as const, options: statusOptions(["none", "recovered", "unrecoverable"]), only: "edit" as const },
                { name: "recovery_note", label: "Ghi chú thu hồi", only: "edit" as const },
              ]
            : []),
        ]
      : []),
  ];

  return (
    <>
    <ResourcePage<Advance>
      embedded={embedded}
      title="Tạm ứng"
      description={isWorker ? "Xin ứng lương và theo dõi trạng thái" : "Duyệt, giải ngân và thu hồi tạm ứng"}
      resource={api.advances}
      params={params}
      searchable={!isWorker}
      searchPlaceholder="Tìm theo tên, mã NV, SĐT…"
      filters={[
        { name: "status", label: "Trạng thái", options: STATUS_FILTER },
        ...(isWorker ? [] : [{ name: "recovery_status", label: "Thu hồi", options: RECOVERY_FILTER }]),
      ]}
      columns={[
        {
          key: "worker",
          header: "Người lao động",
          render: (a) => (
            <div>
              <p className="font-medium text-foreground">{a.worker_label || a.full_name}</p>
              <p className="text-xs text-muted-foreground">{a.employee_code} {a.company_name && `· ${a.company_name}`}</p>
            </div>
          ),
        },
        { key: "amount", header: "Số tiền", sortable: true, render: (a) => <span className="font-medium">{money(a.amount)}</span> },
        { key: "created_at", header: "Ngày báo", sortable: true, render: (a) => dateTime(a.created_at) },
        { key: "recruiter", header: "Người tuyển", render: (a) => a.recruiter_label ?? "—" },
        {
          key: "status",
          header: "Trạng thái",
          render: (a) => (
            <div className="flex flex-col items-start gap-1">
              {!(a.disbursed && a.status === "accepted") && <StatusBadge value={a.status} />}
              {a.disbursed && <Badge tone="blue">Đã chi {date(a.disbursed_at)}</Badge>}
              {a.recovery_status !== "none" && <StatusBadge value={a.recovery_status} />}
            </div>
          ),
        },
        { key: "reason", header: "Lý do", className: "max-w-56 truncate" },
      ]}
      fields={fields}
      createDefaults={{ payout_method: "bank_transfer", ...params }}
      canCreate
      canEdit={(a) => isAdmin || (isStaff && a.status === "pending")}
      canDelete={(a) => isAdmin || (isStaff && a.status === "recruiter_approved" && (a.requested_by === me?.id || a.recruiter === me?.id))}
      createLabel={isWorker ? "Xin tạm ứng" : "Báo ứng"}
      selection={
        isStaff
          ? {
              canSelect: (a) => canApprove(a) || canRecover(a),
              // Mỗi nút chỉ áp dụng cho các đơn đã chọn đúng trạng thái của nó.
              actions: (rows) => {
                const toApprove = rows.filter(canApprove);
                const toRecover = rows.filter(canRecover);
                return (
                  <>
                    {toRecover.length > 0 && (
                      <Button variant="secondary" icon={<LuUndo2 />} loading={bulkBusy === "recover"} disabled={!!bulkBusy}
                        onClick={() => void runMany("recover", toRecover)}>
                        Thu hồi đã chọn ({toRecover.length})
                      </Button>
                    )}
                    {toApprove.length > 0 && (
                      <Button variant="success" icon={<LuCheck />} loading={bulkBusy === "approve"} disabled={!!bulkBusy}
                        onClick={() => void runMany("approve", toApprove)}>
                        Duyệt đã chọn ({toApprove.length})
                      </Button>
                    )}
                  </>
                );
              },
            }
          : undefined
      }
      rowActions={(a, query) => (
        <>
          {!isAdmin && canApprove(a) && (
            <Button size="sm" variant="secondary" icon={<LuCheck className="size-3.5" />} loading={busy(a.id)}
              onClick={() => save.mutate({ id: a.id, data: approveData() })}>
              NVTD duyệt
            </Button>
          )}
          {isAdmin && canApprove(a) && (
            <>
              <Button size="sm" variant="success" icon={<LuCheck className="size-3.5" />} loading={busy(a.id)}
                onClick={() => save.mutate({ id: a.id, data: approveData() })}>
                Duyệt
              </Button>
              <Button size="sm" variant="ghost" className="text-destructive" icon={<LuX className="size-3.5" />}
                onClick={() => {
                  const note = prompt("Lý do từ chối?");
                  if (note?.trim()) save.mutate({ id: a.id, data: { status: "rejected", admin_note: note.trim(), resolved_at: now() } });
                }}>
                Từ chối
              </Button>
            </>
          )}
          {canShowQr(a) && (
            <Button size="sm" variant="primary" icon={<LuQrCode className="size-3.5" />} onClick={() => openQr(a, query)}>
              QR
            </Button>
          )}
          {isAdmin && a.status === "accepted" && !a.disbursed && (
            <Button size="sm" variant="secondary" icon={<LuSend className="size-3.5" />} loading={busy(a.id)}
              onClick={() => disburse(a)}>
              Đã chi
            </Button>
          )}
          {canRecover(a) && (
            <Button size="sm" variant="secondary" icon={<LuUndo2 className="size-3.5" />} loading={busy(a.id)}
              onClick={() => save.mutate({ id: a.id, data: recoverData })}>
              Thu hồi
            </Button>
          )}
        </>
      )}
    />
    {qr && qrFor && (
      <AdvanceQrModal
        key={qrFor.id}
        advance={qrFor}
        busy={busy(qrFor.id)}
        canDisburse={isAdmin}
        queueLoading={isAdmin && queue.isLoading}
        remaining={at >= 0 ? queueRows.length - at - 1 : 0}
        error={save.error}
        onClose={() => setQr(null)}
        onDisburse={() => disburse(qrFor, () => setQr(null))}
        onDisburseNext={() => disburse(qrFor, () => setQr(nextQr ? { ...qr, advance: nextQr } : null))}
      />
    )}
    </>
  );
}

export default function AdvancesPage() {
  return <AdvancesTable embedded={false} />;
}

/** Mã VietQR để admin quét bằng app ngân hàng và chuyển tiền tạm ứng cho NLĐ (như bản cũ). */
function AdvanceQrModal({
  advance: a,
  busy,
  canDisburse,
  queueLoading,
  remaining,
  error,
  onClose,
  onDisburse,
  onDisburseNext,
}: {
  advance: Advance;
  busy: boolean;
  canDisburse: boolean;
  onClose: () => void;
  onDisburse: () => void;
  /** Đang tải danh sách đơn chờ chi → chưa biết đơn tiếp theo */
  queueLoading: boolean;
  /** Số đơn chờ chi còn lại sau đơn này */
  remaining: number;
  error: unknown;
  /** Đánh dấu đã chi rồi mở QR đơn tiếp theo (hết thì đóng) */
  onDisburseNext: () => void;
}) {
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const name = a.bank_account_name || a.full_name;
  const description = buildTransferDescription(DEFAULT_TRANSFER_DESCRIPTION_TEMPLATE, a.full_name);
  const bank = findBank(a.bank_name || "");
  const qrUrl = buildVietQrUrl({
    bankName: a.bank_name || "",
    accountNumber: a.bank_account_number || "",
    accountName: a.bank_account_name,
    amount: Number(a.amount) || undefined,
    description,
  });
  const src = qrUrl && retry > 0 ? `${qrUrl}&_retry=${retry}` : qrUrl;
  // Phím Space chỉ chạy khi QR đã hiện: bấm dồn / giữ phím không đánh dấu nhầm đơn vừa mở.
  const onSpace = useRef<(() => void) | null>(null);
  const fired = useRef(false); // chặn nhấn đúp trước khi `busy` kịp cập nhật
  useEffect(() => {
    if (error) fired.current = false;
  }, [error]);
  useEffect(() => {
    onSpace.current = state === "ready" && !busy && !queueLoading ? onDisburseNext : null;
  });
  useEffect(() => {
    if (!canDisburse) return;
    let handled = false;
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el?.closest("input, textarea, select, [contenteditable=true]") && el.closest('[role="dialog"]')) return;
      // Đang Tab tới một nút trong hộp thoại → để Space bấm đúng nút đó.
      if (el?.closest('[role="dialog"]') && el.matches("button:focus-visible")) return;
      e.preventDefault();
      handled = true;
      if (e.repeat || fired.current || !onSpace.current) return;
      fired.current = true;
      onSpace.current();
    };
    // Firefox bấm nút đang focus ở keyup
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !handled) return;
      e.preventDefault();
      handled = false;
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
    };
  }, [canDisburse]);
  const missing = !a.bank_account_number ? "Chưa có số tài khoản." : !bank ? `Không nhận ra ngân hàng "${a.bank_name || "—"}".` : null;

  return (
    <Modal
      open
      size="lg"
      title="Mã QR chuyển khoản"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" className={cn(canDisburse && "max-sm:hidden")} onClick={onClose}>Đóng</Button>
          {canDisburse && remaining > 0 && (
            <Button variant="secondary" disabled={busy} onClick={onDisburse}>
              Đánh dấu đã chi
            </Button>
          )}
          {canDisburse && (
            <Button variant="success" icon={<LuSend className="size-4" />} loading={busy || queueLoading} onClick={onDisburseNext}
              title={remaining > 0 ? `Đánh dấu đã chi và mở đơn tiếp theo (còn ${remaining} đơn)` : "Đánh dấu đã chi"}>
              {remaining > 0 ? `Đã chi & mở tiếp (${remaining})` : "Đánh dấu đã chi"}
              <kbd className="rounded border border-white/50 px-1 font-sans text-2xs font-semibold mobile:hidden">Space</kbd>
            </Button>
          )}
        </>
      }
    >
      {!!error && <div className="mb-3"><ErrorBox error={error} /></div>}
      <div className="grid gap-4 sm:grid-cols-[240px_1fr]">
        {/* Mã QR */}
        <div className="flex flex-col items-center gap-2">
          <div className="relative grid aspect-[5/6] w-full max-w-60 place-items-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5 shadow-soft">
            {!src || missing ? (
              <div className="flex flex-col items-center gap-2 px-4 text-center text-sm text-[#c9372c]" role="alert">
                <LuTriangleAlert className="size-5" />
                {missing ?? "Không tạo được mã QR."} Sửa thông tin nhận tiền của đơn rồi mở lại.
              </div>
            ) : (
              <>
                {state === "loading" && (
                  <div className="flex flex-col items-center gap-2 text-xs text-slate-500" role="status">
                    <LuLoaderCircle className="size-5 animate-spin text-brand-600" />
                    Đang tải mã QR…
                  </div>
                )}
                {state === "failed" && (
                  <div className="flex flex-col items-center gap-2 px-4 text-center text-xs text-[#c9372c]" role="alert">
                    <LuTriangleAlert className="size-5" />
                    Không tải được mã QR. Kiểm tra lại thông tin nhận tiền.
                    <Button size="sm" variant="secondary" icon={<LuRotateCcw className="size-3.5" />}
                      onClick={() => { setState("loading"); setRetry((n) => n + 1); }}>
                      Tải lại mã QR
                    </Button>
                  </div>
                )}
                <img
                  key={src}
                  src={src}
                  alt={`Mã QR chuyển khoản cho ${a.full_name || "người lao động"}`}
                  className={state === "ready" ? "size-full object-contain" : "absolute size-0 opacity-0"}
                  onLoad={() => setState("ready")}
                  onError={() => setState("failed")}
                />
              </>
            )}
          </div>
          <p className="flex items-center gap-1 text-xs text-slate-500">
            <LuScanLine className="size-3.5" /> Mở app ngân hàng và quét mã
          </p>
          {bank && !missing && (
            <BankAppPicker
              bankCode={bank.code}
              accountName={name ? name.toUpperCase() : undefined}
              accountNumber={a.bank_account_number || ""}
              amount={Number(a.amount) || undefined}
              description={description}
            />
          )}
        </div>

        {/* Thông tin chuyển khoản */}
        <div className="flex min-w-0 flex-col gap-3">
          <div className="rounded-lg bg-brand-50 px-3 py-2.5">
            <p className="text-xs font-medium text-brand-700">Số tiền tạm ứng</p>
            <div className="flex items-center justify-between gap-2">
              <p className="text-2xl font-bold tabular-nums text-brand-700">{money(a.amount)}</p>
              <CopyButton value={String(Math.round(Number(a.amount) || 0))} />
            </div>
          </div>
          <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            <InfoRow label="Người nhận" value={name ? name.toUpperCase() : "—"} strong />
            <InfoRow label="Ngân hàng" value={bank ? `${bank.code} · ${bank.name.split(" - ")[0]}` : a.bank_name || "—"} />
            <InfoRow label="Số tài khoản" value={a.bank_account_number || "—"} mono copy={a.bank_account_number || undefined} />
            <InfoRow label="Nội dung" value={description} copy={description} />
          </dl>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Trên điện thoại: chọn app ngân hàng để mở thẳng (deeplink VietQR) thay vì quét QR.
 * App nào hỗ trợ sẽ tự điền người nhận / số tiền; app không hỗ trợ thì STK đã được copy sẵn để dán.
 */
function BankAppPicker({ bankCode, accountName, accountNumber, amount, description }: { bankCode: string; accountName?: string; accountNumber: string; amount?: number; description: string }) {
  const os = useMemo(mobileOs, []);
  const [open, setOpen] = useState(false);
  const [apps, setApps] = useState<BankApp[] | null>(null);
  const [q, setQ] = useState("");
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !os || apps) return;
    let alive = true;
    void loadBankApps(os).then((list) => alive && setApps(list));
    return () => {
      alive = false;
    };
  }, [open, os, apps]);

  if (!os) return null; // máy tính: quét QR bằng điện thoại

  const last = lastBankApp();
  const key = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const shown = (apps || [])
    .filter((app) => !q.trim() || key(`${app.appName} ${app.appId}`).includes(key(q.trim())))
    .sort((x, y) => Number(y.appId === last) - Number(x.appId === last) || Number(y.autofill === 1) - Number(x.autofill === 1));

  const go = (app: BankApp) => {
    setOpening(app.appId);
    rememberBankApp(app.appId);
    const href = buildBankAppLink(app, { bankCode, accountNumber, amount, description, accountName: accountName && removeVietnameseTone(accountName) });
    const nav = () => {
      window.location.href = href;
      setTimeout(() => setOpening(null), 2500);
    };
    // Copy STK trước: app không tự điền thì chỉ cần dán.
    const copied = navigator.clipboard?.writeText(accountNumber.replace(/\s+/g, ""));
    if (copied) void copied.then(nav, nav);
    else nav();
  };

  return (
    <div className="w-full">
      <Button
        className="w-full"
        variant={open ? "secondary" : "primary"}
        icon={<LuSmartphone className="size-4" />}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        Chuyển bằng app ngân hàng
        <LuChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </Button>
      {open && (
        <div className="mt-2 rounded-lg border border-slate-200 bg-white p-2">
          <label className="mb-2 flex items-center gap-2 rounded-md border border-slate-200 px-2.5 py-1.5 focus-within:border-brand-500">
            <LuSearch className="size-4 shrink-0 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm app ngân hàng…"
              className="min-w-0 flex-1 border-0 !bg-transparent p-0 text-sm shadow-none outline-none focus:ring-0"
            />
          </label>
          {!apps ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500" role="status">
              <LuLoaderCircle className="size-4 animate-spin text-brand-600" /> Đang tải danh sách app…
            </div>
          ) : shown.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Không tìm thấy app.</p>
          ) : (
            <ul className="grid max-h-72 grid-cols-3 gap-1 overflow-y-auto">
              {shown.map((app) => (
                <li key={app.appId}>
                  <button
                    type="button"
                    onClick={() => go(app)}
                    disabled={opening !== null}
                    className="relative flex w-full flex-col items-center gap-1 rounded-md px-1 py-2 text-center hover:bg-slate-50 disabled:opacity-60"
                  >
                    <span className="relative grid size-11 place-items-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                      {app.appId.slice(0, 3)}
                      <img
                        src={app.appLogo}
                        alt=""
                        loading="lazy"
                        className="absolute inset-0 size-full object-cover"
                        onError={(e) => (e.currentTarget.style.display = "none")}
                      />
                      {opening === app.appId && (
                        <span className="absolute inset-0 grid place-items-center bg-white/70">
                          <LuLoaderCircle className="size-5 animate-spin text-brand-600" />
                        </span>
                      )}
                    </span>
                    <span className="line-clamp-2 text-[11px] leading-tight text-slate-700">{app.appName}</span>
                    {app.autofill === 1 ? (
                      <span className="text-[10px] font-medium text-[#1f845a]">Tự điền</span>
                    ) : app.appId === last ? (
                      <span className="text-[10px] font-medium text-brand-600">Dùng gần đây</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 px-1 text-[11px] leading-snug text-slate-500">
            App có nhãn "Tự điền" mở sẵn màn chuyển khoản. App khác chỉ mở lên — số tài khoản đã được copy, dán vào rồi nhập số tiền, nội dung như bên dưới.
          </p>
        </div>
      )}
    </div>
  );
}

function InfoRow({ label, value, copy, mono, strong }: { label: string; value: string; copy?: string; mono?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-center gap-3 px-3 py-2">
      <dt className="w-24 shrink-0 text-xs text-slate-500">{label}</dt>
      <dd className={cn("min-w-0 flex-1 break-words text-sm text-slate-900", mono && "font-mono tracking-wide", strong && "font-semibold")}>
        {value}
      </dd>
      {copy && <CopyButton value={copy} />}
    </div>
  );
}

function CopyButton({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      title="Sao chép"
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-md transition-colors",
        done ? "text-[#1f845a]" : "text-slate-400 hover:bg-slate-100 hover:text-slate-700",
      )}
    >
      {done ? <LuCheck className="size-3.5" /> : <LuCopy className="size-3.5" />}
    </button>
  );
}
