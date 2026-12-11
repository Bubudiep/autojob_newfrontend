import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";

import { api, type CompanySettings } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { Button, Card, ErrorBox, Field, Input, PageHeader, Spinner, Textarea } from "@/components/ui";

import { BackupCard } from "./BackupCard";

type Draft = Partial<CompanySettings>;

export default function SettingsPage() {
  const { me } = useAuth();
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: [api.settings.key], queryFn: api.settings.get });
  const [draft, setDraft] = useState<Draft>({});
  const save = useMutation({
    mutationFn: (data: Draft) => api.settings.update(data),
    onSuccess: (data) => qc.setQueryData([api.settings.key], data),
  });

  useEffect(() => {
    if (settings.data) setDraft(settings.data);
  }, [settings.data]);

  if (settings.isLoading) return <Spinner />;
  const set = <K extends keyof CompanySettings>(k: K, v: CompanySettings[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const text = (k: keyof CompanySettings, label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <Input value={String(draft[k] ?? "")} onChange={(e) => set(k, e.target.value as never)} />
    </Field>
  );
  const check = (k: keyof CompanySettings, label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={Boolean(draft[k])} onChange={(e) => set(k, e.target.checked as never)} /> {label}
    </label>
  );

  function submit(e: FormEvent) {
    e.preventDefault();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { company_code, logo, ...rest } = draft;
    save.mutate(rest);
  }

  return (
    <>
    <form onSubmit={submit}>
      <PageHeader
        title="Cài đặt công ty"
        description={`Mã công ty: ${me?.company?.code} · Gói: ${me?.company?.plan_name ?? "—"}`}
        actions={<Button type="submit" loading={save.isPending}>Lưu cài đặt</Button>}
      />
      <ErrorBox error={settings.error || save.error} />
      {save.isSuccess && <p className="mb-3 text-sm text-[color:var(--status-success-fg)]">Đã lưu.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3 p-4">
          <h2 className="font-semibold">Thông tin hiển thị</h2>
          {text("display_name", "Tên hiển thị")}
          {text("company_name", "Tên pháp lý")}
          {text("slogan", "Khẩu hiệu")}
          {text("address", "Địa chỉ")}
          {text("hotline", "Hotline")}
          {text("email", "Email")}
          <Field label="Giới thiệu">
            <Textarea rows={4} value={draft.about ?? ""} onChange={(e) => set("about", e.target.value)} />
          </Field>
        </Card>
        <Card className="space-y-3 p-4">
          <h2 className="font-semibold">Nghiệp vụ</h2>
          {text("account_code_prefix", "Tiền tố mã tài khoản", "Dùng khi sinh mã người lao động")}
          {text("advance_limit", "Hạn mức tạm ứng mặc định (đ)")}
          <Field label="Quy định tạm ứng">
            <Textarea rows={4} value={draft.advance_rules ?? ""} onChange={(e) => set("advance_rules", e.target.value)} />
          </Field>
          {check("require_approval", "Người lao động đăng ký phải được duyệt")}
          {check("allow_advance_after_leave", "Cho phép ứng lương sau khi nghỉ việc")}
          {check("advance_reporting_enabled", "Bật báo cáo tạm ứng")}
        </Card>
      </div>
    </form>
    {(me?.role === "owner" || me?.role === "admin") && <BackupCard />}
    </>
  );
}
