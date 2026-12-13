import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LuTrash2, LuUpload } from "react-icons/lu";

import { fetchObjectUrl, http, type ID } from "@/api";
import { Button, ErrorBox } from "@/components/ui";
import { initials } from "@/lib/format";
import { prepareUpload } from "@/lib/image";

/** Ảnh đại diện của tài khoản đang đăng nhập (`/api/me/avatar/`), cache theo id file. */
export function useMyAvatar(avatarId: ID | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!avatarId) return setUrl(null);
    let objectUrl: string | null = null;
    let cancelled = false;
    fetchObjectUrl(`/api/me/avatar/?v=${avatarId}`)
      .then((u) => {
        objectUrl = u;
        if (!cancelled) setUrl(u);
      })
      .catch(() => setUrl(null));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [avatarId]);
  return url;
}

/** AJ-105: đổi / gỡ ảnh đại diện. */
export function AvatarEditor({ avatarId, name }: { avatarId: ID | null | undefined; name: string }) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const url = useMyAvatar(avatarId);
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("file", await prepareUpload(file, 512));
      return http<unknown>("/api/me/avatar/", { method: "POST", body: fd });
    },
    onSuccess: (data) => qc.setQueryData(["me"], data),
  });
  const remove = useMutation({
    mutationFn: () => http<unknown>("/api/me/avatar/", { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["me"] }),
  });

  return (
    <div className="flex items-center gap-4">
      <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-100 text-xl font-semibold text-brand-700">
        {url ? <img src={url} alt={name} className="size-full object-cover" /> : initials(name)}
      </div>
      <div className="space-y-2">
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) upload.mutate(f);
          }}
        />
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" icon={<LuUpload />} loading={upload.isPending} onClick={() => input.current?.click()}>
            {avatarId ? "Đổi ảnh" : "Tải ảnh lên"}
          </Button>
          {avatarId && (
            <Button size="sm" variant="ghost" icon={<LuTrash2 />} loading={remove.isPending} onClick={() => remove.mutate()}>
              Gỡ
            </Button>
          )}
        </div>
        <p className="text-xs text-slate-500">PNG, JPG, WEBP · tối đa 5 MB</p>
        {(upload.error || remove.error) && <ErrorBox error={upload.error ?? remove.error} />}
      </div>
    </div>
  );
}
