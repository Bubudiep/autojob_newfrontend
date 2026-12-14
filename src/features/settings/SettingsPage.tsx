import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LuBuilding2, LuEye, LuHandCoins, LuUsers } from "react-icons/lu";

import { api, type CompanySettings, type PrefixPreview } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Tabs, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";

import { BackupCard } from "./BackupCard";
import { PlanCard } from "./PlanCard";

type Draft = Partial<CompanySettings>;
type Tab = "info" | "workers" | "advances" | "plan" | "backup";
/** Tab không dùng form cài đặt (không có nút Lưu). */
const STANDALONE: Tab[] = ["plan", "backup"];

const FORM_ID = "company-settings";

/** Khối cài đặt: tiêu đề + mô tả, nội dung bên dưới. */
function Section({ icon, title, description, children }: { icon: ReactNode; title: string; description?: string; children: ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600">{icon}</span>
        <div>
          <h2 className="font-semibold text-slate-900">{title}</h2>
          {description && <p className="text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      <div className="space-y-4">{children}</div>
    </Card>
  );
}

/** Dòng bật / tắt: nhãn + giải thích bên trái, công tắc bên phải. */
function Toggle({ label, description, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-md border border-slate-200 px-3 py-2.5 hover:bg-slate-50">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-slate-800">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-slate-500">{description}</span>}
      </span>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className={cn(
          "relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand-300",
          checked ? "bg-brand-600" : "bg-slate-300",
        )}
      >
        <span className={cn("absolute top-0.5 size-4 rounded-full bg-white shadow transition-transform", checked ? "translate-x-4.5" : "translate-x-0.5")} />
      </span>
    </label>
  );
}

export default function SettingsPage() {
  const { me } = useAuth();
  const qc = useQueryClient();
  const isAdmin = me?.role === "owner" || me?.role === "admin";
  const settings = useQuery({ queryKey: [api.settings.key], queryFn: api.settings.get });
  const [draft, setDraft] = useState<Draft>({});
  const [tab, setTab] = useState<Tab>("info");
  const save = useMutation({
    mutationFn: (data: Draft & { apply_prefix_to_workers?: boolean }) => api.settings.update(data),
    onSuccess: (data, sent) => {
      qc.setQueryData([api.settings.key], data);
      setAsk(null);
      void qc.invalidateQueries({ queryKey: ["me"] }); // khẩu hiệu / giới thiệu trên tab trình duyệt
      if (sent.apply_prefix_to_workers) void qc.invalidateQueries({ queryKey: [api.workers.key] });
    },
    onError: () => setAsk(null),
  });
  // Đổi tiền tố UID: hỏi có đổi luôn UID của người lao động hiện có không.
  const [ask, setAsk] = useState<PrefixPreview | null>(null);
  const preview = useMutation({ mutationFn: (prefix: string) => api.settings.prefixPreview(prefix) });
  const saving = save.isPending || preview.isPending;

  useEffect(() => {
    if (settings.data) setDraft(settings.data);
  }, [settings.data]);

  if (settings.isLoading) return <Spinner />;
  const dirty = !!settings.data && (Object.keys(draft) as (keyof CompanySettings)[]).some((k) => draft[k] !== settings.data[k]);
  const set = <K extends keyof CompanySettings>(k: K, v: CompanySettings[K]) => {
    save.reset();
    preview.reset();
    setDraft((d) => ({ ...d, [k]: v }));
  };
  const text = (k: keyof CompanySettings, label: string, hint?: string, className?: string) => (
    <Field label={label} hint={hint} className={className}>
      <Input value={String(draft[k] ?? "")} onChange={(e) => set(k, e.target.value as never)} />
    </Field>
  );
  const toggle = (k: keyof CompanySettings, label: string, description?: string) => (
    <Toggle label={label} description={description} checked={Boolean(draft[k])} onChange={(v) => set(k, v as never)} />
  );

  function saveDraft(applyPrefix?: boolean) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { company_code, logo, ...rest } = draft;
    save.mutate(applyPrefix ? { ...rest, apply_prefix_to_workers: true } : rest);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const prefix = draft.account_code_prefix ?? "";
    if (prefix === settings.data?.account_code_prefix) return saveDraft();
    preview.mutate(prefix, { onSuccess: (p) => (p.count > 0 ? setAsk(p) : saveDraft()) });
  }

  const tabs: { value: Tab; label: string }[] = [
    { value: "info", label: "Thông tin công ty" },
    { value: "workers", label: "Người lao động" },
    { value: "advances", label: "Tạm ứng" },
    ...(isAdmin ? [{ value: "plan" as Tab, label: "Gói dịch vụ" }, { value: "backup" as Tab, label: "Sao lưu" }] : []),
  ];

  return (
    <div>
      <PageHeader
        title="Cài đặt công ty"
        description={`Mã công ty: ${me?.company?.code} · Gói: ${me?.company?.plan_name ?? "—"}`}
        actions={!STANDALONE.includes(tab) && (
          <Button type="submit" form={FORM_ID} loading={saving} disabled={!dirty && !saving}>Lưu cài đặt</Button>
        )}
      />
      <Tabs value={tab} onChange={setTab} items={tabs} />
      <ErrorBox error={settings.error || preview.error || save.error} />

      {tab === "plan" ? (
        <PlanCard />
      ) : tab === "backup" ? (
        <BackupCard />
      ) : (
        <form id={FORM_ID} onSubmit={submit} className="max-w-3xl space-y-4">
          {tab === "info" && (
            <Section icon={<LuBuilding2 className="size-4" />} title="Thông tin hiển thị" description="Hiện trên app, trang đăng nhập và giấy tờ xuất ra.">
              <div className="grid gap-3 sm:grid-cols-2">
                {text("display_name", "Tên hiển thị")}
                {text("company_name", "Tên pháp lý")}
                {text("slogan", "Khẩu hiệu", undefined, "sm:col-span-2")}
                {text("hotline", "Hotline")}
                {text("email", "Email")}
                {text("address", "Địa chỉ", undefined, "sm:col-span-2")}
                <Field label="Giới thiệu" className="sm:col-span-2">
                  <Textarea rows={4} value={draft.about ?? ""} onChange={(e) => set("about", e.target.value)} />
                </Field>
              </div>
            </Section>
          )}

          {tab === "workers" && (
            <Section icon={<LuUsers className="size-4" />} title="Người lao động" description="Ai được thêm người lao động, báo đi làm ở đâu, mã tài khoản.">
              {text("account_code_prefix", "Tiền tố mã tài khoản", "Dùng khi sinh mã UID người lao động, vd: HL → HL000123")}
              {toggle(
                "worker_create_managers_only",
                "Chỉ người quản lý nhà máy mới được thêm người lao động",
                "Nhân viên phải đang quản lý ít nhất 1 nhà máy mới thêm được người lao động. Chủ công ty và quản trị vẫn thêm được.",
              )}
              {!draft.worker_create_managers_only && (
                <Field label="Nhân viên báo đi làm ở" hint="Nhà máy nhân viên được chọn khi báo người lao động đi làm.">
                  <Select
                    value={draft.staff_employment_factory_scope ?? "assigned"}
                    onChange={(e) => set("staff_employment_factory_scope", e.target.value as CompanySettings["staff_employment_factory_scope"])}
                  >
                    <option value="assigned">Chỉ nhà máy mình quản lý</option>
                    <option value="all">Mọi nhà máy</option>
                  </Select>
                </Field>
              )}
            </Section>
          )}

          {tab === "workers" && (
            <Section icon={<LuEye className="size-4" />} title="Nhân viên xem được ai" description="Phạm vi người lao động mà nhân viên (không phải quản trị) thấy trong danh sách, lịch sử đi làm, chấm công.">
              {toggle(
                "staff_see_recruited",
                "Người mình tuyển / báo đi làm",
                "Người lao động có lần đi làm gần đây do nhân viên đó tuyển (là người báo đi làm).",
              )}
              {toggle(
                "staff_see_managed_factories",
                "Người ở nhà máy mình quản lý",
                "Người lao động đang làm hoặc mới nghỉ (≤ 180 ngày) ở nhà máy nhân viên đang được phân công quản lý.",
              )}
              {!draft.staff_see_recruited && !draft.staff_see_managed_factories && (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">Tắt cả hai thì nhân viên không thấy người lao động nào.</p>
              )}
            </Section>
          )}

          {tab === "advances" && (
            <Section icon={<LuHandCoins className="size-4" />} title="Tạm ứng" description="Hạn mức và quy định ứng lương của người lao động.">
              {text("advance_limit", "Hạn mức tạm ứng mặc định (đ)", "Nhà máy có hạn mức riêng thì dùng hạn mức của nhà máy.")}
              <Field label="Quy định tạm ứng" hint="Người lao động đọc được khi gửi đơn.">
                <Textarea rows={5} value={draft.advance_rules ?? ""} onChange={(e) => set("advance_rules", e.target.value)} />
              </Field>
              {toggle("allow_advance_after_leave", "Cho phép ứng lương sau khi nghỉ việc")}
              {toggle("advance_reporting_enabled", "Bật báo cáo tạm ứng")}
            </Section>
          )}
        </form>
      )}

      {ask && (
        <Modal
          open
          title="Đổi UID của người lao động hiện có?"
          onClose={() => !saving && setAsk(null)}
          footer={
            <>
              <Button variant="ghost" disabled={saving} onClick={() => setAsk(null)}>Huỷ</Button>
              <Button variant="secondary" disabled={saving} onClick={() => saveDraft()}>Chỉ áp dụng cho người mới</Button>
              <Button loading={saving} onClick={() => saveDraft(true)}>Đổi cả {ask.count} người</Button>
            </>
          }
        >
          <div className="space-y-3 text-sm text-slate-700">
            <p>
              Tiền tố mới là <b>{ask.prefix}</b>. Có <b>{ask.count}</b> người lao động đang dùng UID với tiền tố cũ. Bạn có muốn đổi luôn UID của họ không?
            </p>
            <ul className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs">
              {ask.samples.map((s) => <li key={s.from}>{s.from} → {s.to}</li>)}
              {ask.count > ask.samples.length && <li>…</li>}
            </ul>
            {ask.renumbered > 0 && <p>{ask.renumbered} người được cấp số mới vì số cũ đã có người dùng ở tiền tố {ask.prefix}.</p>}
            <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-800">
              File Excel chấm công, lương còn ghi UID cũ sẽ không khớp được người lao động khi nhập. UID nhập tay và UID lịch sử đi làm không đổi.
            </p>
          </div>
        </Modal>
      )}

      {!STANDALONE.includes(tab) && (dirty || save.isSuccess) && (
        <div className="sticky bottom-0 z-20 mt-4 max-w-3xl rounded-lg border border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur mobile:bottom-20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-slate-600">{dirty ? "Có thay đổi chưa lưu." : "Đã lưu cài đặt."}</span>
            {dirty && (
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => settings.data && setDraft(settings.data)}>Huỷ</Button>
                <Button type="submit" form={FORM_ID} loading={saving}>Lưu cài đặt</Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
