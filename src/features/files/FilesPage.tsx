import { LuDownload, LuEye, LuUpload } from "react-icons/lu";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { api, downloadFile, type CompanyFile } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { Button, ErrorBox, PageHeader, Tabs } from "@/components/ui";
import { bytes, dateTime } from "@/lib/format";
import { FilePreviewModal } from "./FilePreviewModal";
import { canPreview, FileIcon } from "./fileKinds";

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
  const [previewing, setPreviewing] = useState<CompanyFile | null>(null);
  const uploadCategory = tab || "documents"; // tab "Tất cả" → tải vào Tài liệu
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      for (const f of files) await api.files.upload(f, uploadCategory);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [api.files.key] }),
  });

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
                // Chép ra mảng trước: đặt value = "" làm FileList gốc rỗng ngay (mutationFn chạy sau)
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                if (files.length) upload.mutate(files);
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
          {
            key: "_type",
            header: "#",
            className: "w-px",
            render: (f) => <FileIcon name={f.original_name} contentType={f.content_type} />,
          },
          // tên file chiếm phần còn lại và cắt "…" thay vì xuống dòng → mỗi dòng cao bằng nhau, bảng vừa màn hình
          {
            key: "original_name",
            header: "Tên file",
            className: "w-full min-w-40 max-w-0",
            render: (f) => (
              <span className="block truncate font-medium" title={f.original_name}>
                {f.original_name}
              </span>
            ),
          },
          ...(tab
            ? []
            : [{ key: "category", header: "Loại", className: "whitespace-nowrap", render: (f: CompanyFile) => CATEGORIES.find((c) => c.value === f.category)?.label ?? f.category }]),
          { key: "size", header: "Dung lượng", className: "whitespace-nowrap", sortable: true, render: (f) => bytes(f.size) },
          { key: "uploaded_by", header: "Người tải", className: "whitespace-nowrap", render: (f) => f.uploaded_by ?? "—" },
          { key: "created_at", header: "Ngày tải", className: "whitespace-nowrap", sortable: true, render: (f) => dateTime(f.created_at) },
        ]}
        rowActions={(f) => (
          <>
            {canPreview(f.original_name, f.content_type) && (
              <Button size="sm" variant="ghost" title="Xem trước" icon={<LuEye className="size-4" />} onClick={() => setPreviewing(f)} />
            )}
            <Button size="sm" variant="ghost" icon={<LuDownload className="size-4" />} onClick={() => void downloadFile(api.files.downloadPath(f.id), f.original_name)} />
          </>
        )}
        canDelete={isAdmin}
        onRowClick={(f) => canPreview(f.original_name, f.content_type) && setPreviewing(f)}
      />
      <FilePreviewModal file={previewing} onClose={() => setPreviewing(null)} />
    </div>
  );
}
