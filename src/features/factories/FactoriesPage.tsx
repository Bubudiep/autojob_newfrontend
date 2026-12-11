import { useState } from "react";

import {
  api,
  type Factory,
  type FactoryManager,
  type RecruitmentArea,
  type RecruitmentEntity,
} from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { PageHeader, Tabs } from "@/components/ui";
import { StatusBadge, statusOptions } from "@/components/ui/status";
import { date, money } from "@/lib/format";

type Tab = "factories" | "managers" | "entities" | "areas";

export default function FactoriesPage() {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>("factories");
  const status = { name: "status", label: "Trạng thái", type: "select" as const, options: statusOptions(["active", "inactive"]), required: true };

  return (
    <div>
      <PageHeader title="Nhà máy & đối tác" description="Danh mục nhà máy, người quản lý nhà máy (QLNM), đơn vị tuyển dụng và khu vực" />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "factories", label: "Nhà máy" },
          { value: "managers", label: "Quản lý nhà máy" },
          { value: "entities", label: "Nhà chính / đối tác" },
          { value: "areas", label: "Khu vực tuyển dụng" },
        ]}
      />

      {tab === "factories" && (
        <ResourcePage<Factory>
          embedded
          title="Nhà máy"
          resource={api.factories}
          defaultOrdering="name"
          filters={[{ name: "status", label: "Trạng thái", options: statusOptions(["active", "inactive"]) }]}
          columns={[
            { key: "name", header: "Tên nhà máy", sortable: true, render: (f) => <span className="font-medium">{f.name}</span> },
            { key: "code", header: "Mã" },
            { key: "hotline", header: "Hotline" },
            { key: "attendance_cutoff_day", header: "Ngày chốt công" },
            { key: "advance_limit", header: "Hạn mức ứng", render: (f) => money(f.advance_limit) },
            { key: "status", header: "Trạng thái", render: (f) => <StatusBadge value={f.status} /> },
          ]}
          fields={[
            { name: "name", label: "Tên nhà máy", required: true },
            { name: "code", label: "Mã" },
            { name: "hotline", label: "Hotline" },
            { name: "attendance_cutoff_day", label: "Ngày chốt công", type: "number" },
            { name: "advance_limit", label: "Hạn mức tạm ứng", type: "money" },
            status,
            { name: "address", label: "Địa chỉ", wide: true },
            { name: "note", label: "Ghi chú", type: "textarea" },
          ]}
          createDefaults={{ status: "active" }}
          canCreate={isAdmin}
          canEdit={isAdmin}
          canDelete={isAdmin}
          createLabel="Thêm nhà máy"
        />
      )}

      {tab === "managers" && (
        <ResourcePage<FactoryManager>
          embedded
          searchable={false}
          title="Quản lý nhà máy"
          resource={api.factoryManagers}
          filters={[{ name: "factory", label: "Nhà máy", resource: api.factories }]}
          columns={[
            { key: "factory", header: "Nhà máy", render: (m) => m.factory_label },
            { key: "staff", header: "Nhân viên QLNM", render: (m) => m.staff_label },
            { key: "active_from", header: "Từ ngày", render: (m) => date(m.active_from) },
            { key: "active_to", header: "Đến ngày", render: (m) => date(m.active_to) },
            { key: "status", header: "Trạng thái", render: (m) => <StatusBadge value={m.status} /> },
          ]}
          fields={[
            { name: "factory", label: "Nhà máy", type: "relation", resource: api.factories, required: true },
            { name: "staff", label: "Nhân viên", type: "relation", resource: api.members, relationParams: { role: "staff" }, required: true },
            { name: "active_from", label: "Từ ngày", type: "date" },
            { name: "active_to", label: "Đến ngày", type: "date" },
            status,
            { name: "note", label: "Ghi chú", type: "textarea" },
          ]}
          createDefaults={{ status: "active" }}
          canCreate={isAdmin}
          canEdit={isAdmin}
          canDelete={isAdmin}
          createLabel="Gán QLNM"
        />
      )}

      {tab === "entities" && (
        <ResourcePage<RecruitmentEntity>
          embedded
          title="Đơn vị tuyển dụng"
          resource={api.recruitmentEntities}
          defaultOrdering="name"
          columns={[
            { key: "name", header: "Tên", sortable: true, render: (e) => <span className="font-medium">{e.name}</span> },
            { key: "hotline", header: "Hotline" },
            { key: "address", header: "Địa chỉ" },
            { key: "status", header: "Trạng thái", render: (e) => <StatusBadge value={e.status} /> },
          ]}
          fields={[
            { name: "name", label: "Tên", required: true },
            { name: "hotline", label: "Hotline" },
            status,
            { name: "address", label: "Địa chỉ", wide: true },
            { name: "note", label: "Ghi chú", type: "textarea" },
          ]}
          createDefaults={{ status: "active" }}
          canCreate={isAdmin}
          canEdit={isAdmin}
          canDelete={isAdmin}
          createLabel="Thêm đơn vị"
        />
      )}

      {tab === "areas" && (
        <ResourcePage<RecruitmentArea>
          embedded
          title="Khu vực"
          resource={api.recruitmentAreas}
          defaultOrdering="name"
          columns={[
            { key: "name", header: "Khu vực", sortable: true },
            { key: "note", header: "Ghi chú" },
          ]}
          fields={[
            { name: "name", label: "Tên khu vực", required: true },
            { name: "note", label: "Ghi chú", type: "textarea" },
          ]}
          canCreate={isAdmin}
          canEdit={isAdmin}
          canDelete={isAdmin}
          createLabel="Thêm khu vực"
        />
      )}
    </div>
  );
}
