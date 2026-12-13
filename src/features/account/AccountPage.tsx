import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { LuKeyRound, LuLandmark, LuUser } from "react-icons/lu";
import { useLocation } from "react-router";

import { api, type Profile } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { Button, Card, ErrorBox, Field, Input, PageHeader, Select } from "@/components/ui";
import { RoleBadge } from "@/components/ui/status";
import { BANK_NAMES } from "@/lib/vietqr";

import { AvatarEditor } from "./AvatarEditor";
import { ChangePasswordForm } from "./ChangePasswordForm";

type Draft = { full_name: string; email: string; phone: string; profile: Partial<Profile> };

type FieldDef = [keyof Profile, string, string?];

const PERSONAL_FIELDS: FieldDef[] = [
  ["date_of_birth", "Ngày sinh", "date"],
  ["address", "Địa chỉ"],
  ["hometown", "Quê quán"],
  ["cccd", "Số CCCD"],
  ["cccd_issue_date", "Ngày cấp CCCD", "date"],
  ["position", "Chức vụ"],
  ["department", "Bộ phận"],
];

const BANK_FIELDS: FieldDef[] = [
  ["bank_name", "Ngân hàng"],
  ["bank_account_number", "Số tài khoản"],
  ["bank_account_name", "Chủ tài khoản"],
];

type Section = "personal" | "bank";

export default function AccountPage() {
  const { me } = useAuth();
  const qc = useQueryClient();
  const { hash } = useLocation();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [section, setSection] = useState<Section | null>(null);
  const save = useMutation({
    mutationFn: (d: Draft) => api.me.update(d),
    onSuccess: (data) => qc.setQueryData(["me"], data),
  });

  useEffect(() => {
    if (me) setDraft({ full_name: me.full_name, email: me.email, phone: me.phone, profile: { ...me.profile } });
  }, [me]);
  // Trang chủ nhắc cài ngân hàng → /ho-so#ngan-hang: cuộn tới card ngân hàng
  const ready = !!draft;
  useEffect(() => {
    if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [ready, hash]);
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

  const submit = (s: Section) => (e: FormEvent) => {
    e.preventDefault();
    setSection(s);
    save.mutate(draft!);
  };
  const fields = (defs: FieldDef[]) =>
    defs.map(([k, label, type]) => (
      <Field key={k} label={label}>
        <Input type={type ?? "text"} value={String(draft.profile[k] ?? "")} onChange={(e) => setP(k, e.target.value)} list={k === "bank_name" ? "dl-bank-me" : undefined} />
      </Field>
    ));
  const footer = (s: Section, label: string) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="submit" loading={save.isPending && section === s}>{label}</Button>
      {section === s && save.isSuccess && <span className="text-sm text-[color:var(--status-success-fg)]">Đã lưu.</span>}
    </div>
  );
  const bankMissing = !me.profile?.bank_name?.trim() || !me.profile?.bank_account_number?.trim();

  return (
    <div>
      <PageHeader title="Hồ sơ của tôi" description={`Đăng nhập: ${me.login_id}`} />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Card className="p-4">
            <form onSubmit={submit("personal")} className="space-y-4">
              <h2 className="flex items-center gap-2 font-semibold"><LuUser className="size-4 text-muted-foreground" /> Thông tin cá nhân</h2>
              <AvatarEditor avatarId={me.profile?.avatar} name={me.full_name || me.username} />
              <div className="flex items-center gap-2"><RoleBadge role={me.role || "owner"} /> <span className="text-sm text-muted-foreground">{me.company?.name}</span></div>
              {section === "personal" && <ErrorBox error={save.error} />}
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Họ tên"><Input value={draft.full_name} onChange={(e) => setDraft({ ...draft, full_name: e.target.value })} /></Field>
                <Field label="Số điện thoại"><Input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} /></Field>
                <Field label="Email"><Input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></Field>
                <Field label="Giới tính">
                  <Select value={draft.profile.gender ?? ""} onChange={(e) => setP("gender", e.target.value)}>
                    <option value="">—</option><option value="Nam">Nam</option><option value="Nữ">Nữ</option><option value="Khác">Khác</option>
                  </Select>
                </Field>
                {fields(PERSONAL_FIELDS)}
              </div>
              {footer("personal", "Lưu thông tin")}
            </form>
          </Card>
          <div id="ngan-hang" className="scroll-mt-20">
          <Card className="p-4">
            <form onSubmit={submit("bank")} className="space-y-4">
              <div>
                <h2 className="flex items-center gap-2 font-semibold"><LuLandmark className="size-4 text-muted-foreground" /> Tài khoản ngân hàng</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">Dùng để nhận chuyển khoản (giữ lương, thanh toán…).</p>
              </div>
              {bankMissing && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">Bạn chưa cài thông tin ngân hàng.</p>}
              {section === "bank" && <ErrorBox error={save.error} />}
              <div className="grid gap-3 sm:grid-cols-2">{fields(BANK_FIELDS)}</div>
              <datalist id="dl-bank-me">{BANK_NAMES.map((b) => <option key={b} value={b} />)}</datalist>
              {footer("bank", "Lưu ngân hàng")}
            </form>
          </Card>
          </div>
        </div>
        <Card className="h-fit p-4">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><LuKeyRound className="size-4 text-muted-foreground" /> Đổi mật khẩu</h2>
          <ChangePasswordForm />
        </Card>
      </div>
    </div>
  );
}
