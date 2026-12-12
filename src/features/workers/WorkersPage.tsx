import { useState } from "react";
import { useNavigate } from "react-router";
import { LuScanLine } from "react-icons/lu";

import { api, type Worker } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { Button } from "@/components/ui";
import { StatusBadge, statusOptions } from "@/components/ui/status";
import { date } from "@/lib/format";

import { WORKER_FIELDS } from "./fields";
import { QuickWorkerDialog } from "./QuickWorkerDialog";

export default function WorkersPage() {
  const navigate = useNavigate();
  const { isStaff, isAdmin } = useAuth();
  const [quick, setQuick] = useState(false);
  return (
    <>
    <ResourcePage<Worker>
      title="Người lao động"
      description="Hồ sơ lao động, CCCD, ngân hàng và lịch sử đi làm"
      resource={api.workers}
      searchPlaceholder="Tìm theo tên, UID, mã NV, SĐT, CCCD…"
      defaultOrdering="full_name"
      filters={[
        { name: "approval_status", label: "Duyệt", options: statusOptions(["pending", "approved", "rejected"]) },
        { name: "status", label: "Trạng thái", options: statusOptions(["active", "disabled"]) },
        ...(isStaff
          ?[{ name: "recruited_by_me", label: "Người tuyển", options: [{ value: "1", label: "Do tôi tuyển" }] }]
          : []),
      ]}
      columns={[
        {
          key: "full_name",
          header: "Họ tên",
          sortable: true,
          render: (w) => (
            <div>
              <p className="font-medium text-foreground">{w.full_name || "—"}</p>
              <p className="text-xs text-muted-foreground">{w.phone}</p>
            </div>
          ),
        },
        { key: "uid", header: "UID", sortable: true },
        { key: "employee_code", header: "Mã NV" },
        { key: "cccd", header: "CCCD" },
        { key: "date_of_birth", header: "Ngày sinh", render: (w) => date(w.date_of_birth) },
        { key: "approval_status", header: "Hồ sơ", render: (w) => <StatusBadge value={w.approval_status} /> },
        { key: "status", header: "Trạng thái", render: (w) => <StatusBadge value={w.status} /> },
      ]}
      fields={isAdmin ? WORKER_FIELDS : WORKER_FIELDS.filter((f) => f.name !== "approval_status" && f.name !== "status")}
      createDefaults={{ approval_status: "approved", status: "active" }}
      canCreate={isStaff}
      canEdit={isStaff}
      canDelete={isAdmin}
      createLabel="Thêm người lao động"
      onRowClick={(w) => navigate(`/lao-dong/${w.id}`)}
      headerActions={
        isStaff ? (
          <Button variant="secondary" icon={<LuScanLine />} onClick={() => setQuick(true)}>
            Tạo nhanh (CCCD)
          </Button>
        ) : null
      }
    />
    <QuickWorkerDialog open={quick} onClose={() => setQuick(false)} />
    </>
  );
}
