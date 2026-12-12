import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";

import { api, type Profile } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { Button, Card, ErrorBox, Field, Input, PageHeader, Select } from "@/components/ui";
import { RoleBadge } from "@/components/ui/status";
import { BANK_NAMES } from "@/lib/vietqr";

import { AvatarEditor } from "./AvatarEditor";
import { ChangePasswordForm } from "./ChangePasswordForm";

type Draft = { full_name: string; email: string; phone: string; profile: Partial<Profile> };

const PROFILE_FIELDS: [keyof Profile, string, string?][] = [
  ["date_of_birth", "Ngày sinh", "date"],
  ["address", "Địa chỉ"],
  ["hometown", "Quê quán"],
  ["cccd", "Số CCCD"],
  ["cccd_issue_date", "Ngày cấp CCCD", "date"],
  ["position", "Chức vụ"],
  ["department", "Bộ phận"],
  ["bank_name", "Ngân hàng"],
  ["bank_account_number", "Số tài khoản"],
  ["bank_account_name", "Chủ tài khoản"],
];

export default function AccountPage() {
  const { me } = useAuth();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const save = useMutation({
    mutationFn: (d: Draft) => api.me.update(d),
    onSuccess: (data) => qc.setQueryData(["me"], data),
  });

  useEffect(() => {
    if (me) setDraft({ full_name: me.full_name, email: me.email, phone: me.phone, profile: { ...me.profile } });
  }, [me]);
  if (!me || !draft) return null;
  if (me.admin_mode) {
    return (
      <div>
        <PageHeader title="Hồ sơ của tôi" />
        <Card className="p-4 text-sm text-muted-foreground">
          Đang ở chế độ quản trị nền tảng ({me.username}). Hồ sơ và mật khẩu quản lý ở app quản trị, không sửa ở đây.
        </Card>
      </div>
    );
  }

  const setP = (k: keyof Profile, v: string) => setDraft({ ...draft, profile: { ...draft.profile, [k]: v || (k.endsWith("date") || k === "date_of_birth" ? null : "") } });

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate(draft!);
  }

  return (
    <div>
      <PageHeader title="Hồ sơ của tôi" description={`Đăng nhập: ${me.login_id}`} />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card className="p-4">
          <form onSubmit={submit} className="space-y-4">
            <AvatarEditor avatarId={me.profile?.avatar} name={me.full_name || me.username} />
            <div className="flex items-center gap-2"><RoleBadge role={me.role || "owner"} /> <span className="text-sm text-muted-foreground">{me.company?.name}</span></div>
            <ErrorBox error={save.error} />
            {save.isSuccess && <p className="text-sm text-[color:var(--status-success-fg)]">Đã lưu hồ sơ.</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Họ tên"><Input value={draft.full_name} onChange={(e) => setDraft({ ...draft, full_name: e.target.value })} /></Field>
              <Field label="Số điện thoại"><Input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} /></Field>
              <Field label="Email"><Input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></Field>
              <Field label="Giới tính">
                <Select value={draft.profile.gender ?? ""} onChange={(e) => setP("gender", e.target.value)}>
                  <option value="">—</option><option value="Nam">Nam</option><option value="Nữ">Nữ</option><option value="Khác">Khác</option>
                </Select>
              </Field>
              {PROFILE_FIELDS.map(([k, label, type]) => (
                <Field key={k} label={label}>
                  <Input type={type ?? "text"} value={String(draft.profile[k] ?? "")} onChange={(e) => setP(k, e.target.value)} list={k === "bank_name" ? "dl-bank-me" : undefined} />
                </Field>
              ))}
            </div>
            <datalist id="dl-bank-me">{BANK_NAMES.map((b) => <option key={b} value={b} />)}</datalist>
            <Button type="submit" loading={save.isPending}>Lưu hồ sơ</Button>
          </form>
        </Card>
        <Card className="h-fit p-4">
          <h2 className="mb-3 font-semibold">Đổi mật khẩu</h2>
          <ChangePasswordForm />
        </Card>
      </div>
    </div>
  );
}
