import { useState } from "react";

import { api, type NotebookCategory, type NotebookEntry } from "@/api";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { PageHeader, Tabs } from "@/components/ui";
import { StatusBadge, statusOptions } from "@/components/ui/status";
import { date, money } from "@/lib/format";

const STATUSES = ["pending", "done", "cancelled", "other"];

export default function NotebookPage() {
  const [tab, setTab] = useState<"entries" | "categories">("entries");
  return (
    <div>
      <PageHeader title="Sổ tay" description="Ghi chép thu chi, việc cần làm theo danh mục" />
      <Tabs value={tab} onChange={setTab} items={[{ value: "entries", label: "Ghi chép" }, { value: "categories", label: "Danh mục" }]} />
      {tab === "entries" ? (
        <ResourcePage<NotebookEntry>
          embedded
          title="Ghi chép"
          resource={api.notebookEntries}
          defaultOrdering="-date"
          searchPlaceholder="Tìm ghi chú, người liên quan…"
          filters={[
            { name: "status", label: "Trạng thái", options: statusOptions(STATUSES) },
            { name: "category", label: "Danh mục", resource: api.notebookCategories, optionLabel: (c: NotebookCategory) => c.name },
          ]}
          columns={[
            { key: "date", header: "Ngày", sortable: true, render: (e) => date(e.date) },
            { key: "category", header: "Danh mục", render: (e) => e.category_label ?? "—" },
            { key: "person", header: "Người liên quan", render: (e) => e.worker_label || e.other_person || "—" },
            { key: "amount", header: "Số tiền", sortable: true, render: (e) => (Number(e.amount) ? money(e.amount) : "—") },
            { key: "note", header: "Ghi chú", className: "max-w-sm whitespace-pre-wrap" },
            { key: "status", header: "Trạng thái", render: (e) => <StatusBadge value={e.status} /> },
          ]}
          fields={[
            { name: "date", label: "Ngày", type: "date" },
            { name: "category", label: "Danh mục", type: "relation", resource: api.notebookCategories, optionLabel: (c: NotebookCategory) => c.name },
            { name: "worker", label: "Người lao động", type: "relation", resource: api.workers },
            { name: "other_person", label: "Người khác" },
            { name: "amount", label: "Số tiền", type: "money" },
            { name: "status", label: "Trạng thái", type: "select", options: statusOptions(STATUSES), required: true },
            { name: "note", label: "Ghi chú", type: "textarea" },
          ]}
          createDefaults={{ status: "pending", date: new Date().toISOString().slice(0, 10) }}
          canCreate canEdit canDelete
        />
      ) : (
        <ResourcePage<NotebookCategory>
          embedded
          title="Danh mục"
          resource={api.notebookCategories}
          defaultOrdering="name"
          columns={[{ key: "name", header: "Tên danh mục", sortable: true }]}
          fields={[{ name: "name", label: "Tên danh mục", required: true }]}
          canCreate canEdit canDelete
        />
      )}
    </div>
  );
}
