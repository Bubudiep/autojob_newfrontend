import { useEffect, useState } from "react";

import { api, fetchObjectUrl, type ID } from "@/api";
import { Spinner } from "@/components/ui";

/** Ảnh cần quyền (CCCD) → tải qua API kèm token rồi hiển thị bằng blob URL. */
export function SecureImage({ fileId, alt }: { fileId: ID | null; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!fileId) return;
    let objectUrl: string | null = null;
    let cancelled = false;
    fetchObjectUrl(api.files.inlinePath(fileId))
      .then((u) => {
        objectUrl = u;
        if (!cancelled) setUrl(u);
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileId]);

  if (!fileId) return <div className="grid h-40 place-items-center rounded-lg bg-muted text-xs text-muted-foreground">Không có ảnh</div>;
  if (failed) return <div className="grid h-40 place-items-center rounded-lg bg-destructive/10 text-xs text-destructive">Không tải được ảnh</div>;
  if (!url) return <div className="grid h-40 place-items-center rounded-lg bg-muted"><Spinner /></div>;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img src={url} alt={alt} className="h-40 w-full rounded-lg object-cover" />
    </a>
  );
}
