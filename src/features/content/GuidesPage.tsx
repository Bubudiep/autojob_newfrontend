import { useState } from "react";

import { api, downloadFile, useList, type Guide, type GuideDocument, type TransportContact } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { Button, Card, EmptyState, PageHeader, Spinner, Tabs } from "@/components/ui";

function GuideReader() {
  const list = useList(api.guides, { page_size: 100, ordering: "order" });
  const [openId, setOpenId] = useState<number | null>(null);
  if (list.isLoading) return <Spinner />;
  if (!list.data?.results.length) return <EmptyState title="Chưa có hướng dẫn" />;
  return (
    <div className="space-y-2">
      {list.data.results.map((g) => (
        <Card key={g.id} className="overflow-hidden">
          <button className="flex w-full items-center gap-3 px-4 py-3 text-left font-medium hover:bg-muted/60" onClick={() => setOpenId(openId === g.id ? null : g.id)}>
            <span>{g.icon}</span> {g.title}
          </button>
          {openId === g.id && (
            <div
              className="whitespace-pre-wrap border-t border-border/60 px-4 py-3 text-foreground"
              style={{ fontSize: g.font_size ? `${g.font_size}px` : undefined }}
            >
              {g.content.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, "")}
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

type Tab = "guides" | "documents" | "transport" | "manage";

export default function GuidesPage() {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>("guides");
  return (
    <div>
      <PageHeader title="Hướng dẫn & liên hệ" description="Hướng dẫn sử dụng, tài liệu và liên hệ xe đưa đón" />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "guides", label: "Hướng dẫn" },
          { value: "documents", label: "Tài liệu" },
          { value: "transport", label: "Xe đưa đón" },
          ...(isAdmin ? [{ value: "manage" as const, label: "Quản lý hướng dẫn" }] : []),
        ]}
      />
      {tab === "guides" && <GuideReader />}
      {tab === "documents" && (
        <ResourcePage<GuideDocument>
          embedded
          title="Tài liệu"
          resource={api.guideDocuments}
          defaultOrdering="order"
          columns={[
            { key: "title", header: "Tài liệu", render: (d) => <span className="font-medium">{d.title}</span> },
            { key: "description", header: "Mô tả" },
            { key: "files", header: "Tệp", render: (d) => (
              <div className="flex flex-wrap gap-1">
                {d.files.map((id, i) => (
                  <Button key={id} size="sm" variant="secondary" onClick={() => void downloadFile(api.files.downloadPath(id), `${d.title}-${i + 1}`)}>
                    Tải {i + 1}
                  </Button>
                ))}
              </div>
            ) },
          ]}
          fields={[
            { name: "title", label: "Tiêu đề", required: true },
            { name: "order", label: "Thứ tự", type: "number" },
            { name: "description", label: "Mô tả", type: "textarea" },
          ]}
          canCreate={isAdmin} canEdit={isAdmin} canDelete={isAdmin}
        />
      )}
      {tab === "transport" && (
        <ResourcePage<TransportContact>
          embedded
          title="Xe đưa đón"
          resource={api.transportContacts}
          columns={[
            { key: "title", header: "Tuyến", render: (t) => <span className="font-medium">{t.title}</span> },
            { key: "run_time", header: "Giờ chạy" },
            { key: "carrier_name", header: "Nhà xe" },
            { key: "phone", header: "Điện thoại", render: (t) => <a className="text-primary" href={`tel:${t.phone}`}>{t.phone}</a> },
          ]}
          fields={[
            { name: "title", label: "Tuyến", required: true },
            { name: "phone", label: "Điện thoại", required: true },
            { name: "run_time", label: "Giờ chạy" },
            { name: "carrier_name", label: "Nhà xe" },
          ]}
          canCreate={isAdmin} canEdit={isAdmin} canDelete={isAdmin}
        />
      )}
      {tab === "manage" && isAdmin && (
        <ResourcePage<Guide>
          embedded
          title="Hướng dẫn"
          resource={api.guides}
          defaultOrdering="order"
          columns={[
            { key: "order", header: "#" },
            { key: "title", header: "Tiêu đề", render: (g) => <span className="font-medium">{g.icon} {g.title}</span> },
            { key: "target_type", header: "Đối tượng" },
          ]}
          fields={[
            { name: "title", label: "Tiêu đề", required: true },
            { name: "icon", label: "Biểu tượng (emoji)" },
            { name: "order", label: "Thứ tự", type: "number" },
            { name: "font_size", label: "Cỡ chữ", type: "number" },
            { name: "target_type", label: "Đối tượng", type: "select", options: [{ value: "all", label: "Tất cả" }, { value: "users", label: "Người dùng" }, { value: "factories", label: "Nhà máy" }], required: true },
            { name: "content", label: "Nội dung", type: "textarea" },
          ]}
          createDefaults={{ target_type: "all", order: 0 }}
          canCreate canEdit canDelete
        />
      )}
    </div>
  );
}
