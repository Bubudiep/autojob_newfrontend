import { LuDownload, LuEye, LuUpload } from "react-icons/lu";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { api, downloadFile, fetchObjectUrl, type CompanyFile } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { Button, ErrorBox, PageHeader, Tabs } from "@/components/ui";
import { bytes, dateTime } from "@/lib/format";

const CATEGORIES = [
  { value: "documents", label: "Tài liệu" },
  { value: "avatars", label: "Ảnh đại diện / CCCD" },
  { value: "imports", label: "File nhập" },
  { value: "exports", label: "File xuất" },
];

export default function FilesPage() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState("");
  const uploadCategory = tab || "documents"; // tab "Tất cả" → tải vào Tài liệu
  const upload = useMutation({
    mutationFn: async (files: FileList) => {
      for (const f of Array.from(files)) await api.files.upload(f, uploadCategory);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [api.files.key] }),
  });

  async function preview(f: CompanyFile) {
    const url = await fetchObjectUrl(api.files.inlinePath(f.id));
    window.open(url, "_blank", "noopener");
  }

  return (
    <div>
      <PageHeader
        title="Tài liệu"
        description="File lưu trong thư mục riêng của công ty (tính vào dung lượng gói)"
        actions={
          <>
            <input
              ref={input}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files) upload.mutate(e.target.files);
                e.target.value = "";
              }}
            />
            <Button icon={<LuUpload className="size-4" />} loading={upload.isPending} onClick={() => input.current?.click()}>
              Tải lên
            </Button>
          </>
        }
      />
      <Tabs value={tab} onChange={setTab} items={[{ value: "", label: "Tất cả" }, ...CATEGORIES]} />
      <ErrorBox error={upload.error} />
      <ResourcePage<CompanyFile>
        key={tab}
        embedded
        title="Tài liệu"
        resource={api.files}
        searchable={false}
        params={tab ? { category: tab } : undefined}
        columns={[
          { key: "original_name", header: "Tên file", render: (f) => <span className="font-medium">{f.original_name}</span> },
          ...(tab
            ? []
            : [{ key: "category", header: "Loại", render: (f: CompanyFile) => CATEGORIES.find((c) => c.value === f.category)?.label ?? f.category }]),
          { key: "size", header: "Dung lượng", sortable: true, render: (f) => bytes(f.size) },
          { key: "uploaded_by", header: "Người tải", render: (f) => f.uploaded_by ?? "—" },
          { key: "created_at", header: "Ngày tải", sortable: true, render: (f) => dateTime(f.created_at) },
        ]}
        rowActions={(f) => (
          <>
            {/^(image\/|application\/pdf)/.test(f.content_type) && (
              <Button size="sm" variant="ghost" icon={<LuEye className="size-4" />} onClick={() => void preview(f)} />
            )}
            <Button size="sm" variant="ghost" icon={<LuDownload className="size-4" />} onClick={() => void downloadFile(api.files.downloadPath(f.id), f.original_name)} />
          </>
        )}
        canDelete={isAdmin}
      />
    </div>
  );
}
