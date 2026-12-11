import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { api } from "@/api";
import { Button, ErrorBox, Field, Input } from "@/components/ui";

export function ChangePasswordForm({ requireOld = true, onDone }: { requireOld?: boolean; onDone?: () => void }) {
  const qc = useQueryClient();
  const [oldPw, setOldPw] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [localError, setLocalError] = useState("");
  const mutation = useMutation({
    mutationFn: () => api.me.changePassword({ old_password: oldPw || undefined, new_password: pw }),
    onSuccess: async () => {
      setOldPw(""); setPw(""); setPw2("");
      await qc.invalidateQueries({ queryKey: ["me"] });
      onDone?.();
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setLocalError(pw !== pw2 ? "Mật khẩu nhập lại không khớp." : "");
    if (pw === pw2) mutation.mutate();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <ErrorBox error={localError || mutation.error} />
      {mutation.isSuccess && <p className="text-sm text-[color:var(--status-success-fg)]">Đã đổi mật khẩu.</p>}
      {requireOld && (
        <Field label="Mật khẩu hiện tại">
          <Input type="password" autoComplete="current-password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} required />
        </Field>
      )}
      <Field label="Mật khẩu mới">
        <Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={8} />
      </Field>
      <Field label="Nhập lại mật khẩu mới">
        <Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
      </Field>
      <Button type="submit" loading={mutation.isPending}>Đổi mật khẩu</Button>
    </form>
  );
}
