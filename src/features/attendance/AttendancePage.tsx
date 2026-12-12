import { api, type AttendanceRecord } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import type { FormField } from "@/components/resource/types";
import { Badge } from "@/components/ui";
import { date, number } from "@/lib/format";

import { SalaryEstimateCard } from "./SalaryEstimateCard";

const SHIFT = [
  { value: "day", label: "Ca ngày" },
  { value: "night", label: "Ca đêm" },
];

export default function AttendancePage() {
  const { isWorker, isStaff, isAdmin } = useAuth();

  const fields: FormField[] = [
    ...(isWorker ? [] : [{ name: "worker", label: "Người lao động", type: "relation" as const, resource: api.workers, required: true }]),
    { name: "date", label: "Ngày", type: "date", required: true },
    { name: "shift", label: "Ca", type: "select", options: SHIFT, required: true },
    { name: "hc_hours", label: "Giờ hành chính", type: "number" },
    { name: "ot_hours", label: "Giờ tăng ca", type: "number" },
    { name: "is_sunday", label: "Chủ nhật", type: "checkbox" },
    { name: "is_holiday", label: "Ngày lễ", type: "checkbox" },
    { name: "note", label: "Ghi chú", type: "textarea" },
  ];

  return (
    <ResourcePage<AttendanceRecord>
      title="Chấm công"
      description={isWorker ? "Tự ghi giờ làm hằng ngày để đối chiếu với bảng công nhà máy" : "Giờ làm người lao động tự ghi"}
      resource={api.attendanceRecords}
      top={<SalaryEstimateCard pickWorker={!isWorker} />}
      defaultOrdering="-date"
      searchable={false}
      filters={[
        ...(isWorker ? [] : [{ name: "worker", label: "Người lao động", resource: api.workers }]),
        { name: "shift", label: "Ca", options: SHIFT },
      ]}
      columns={[
        ...(isWorker ? [] : [{ key: "worker", header: "Người lao động", render: (r: AttendanceRecord) => r.worker_label }]),
        { key: "date", header: "Ngày", sortable: true, render: (r) => date(r.date) },
        { key: "shift", header: "Ca", render: (r) => (r.shift === "night" ? "Đêm" : "Ngày") },
        { key: "hc_hours", header: "Giờ HC", render: (r) => number(r.hc_hours) },
        { key: "ot_hours", header: "Giờ OT", render: (r) => number(r.ot_hours) },
        {
          key: "flags",
          header: "",
          render: (r) => (
            <span className="flex gap-1">
              {r.is_sunday && <Badge tone="blue">CN</Badge>}
              {r.is_holiday && <Badge tone="red">Lễ</Badge>}
            </span>
          ),
        },
        { key: "note", header: "Ghi chú" },
      ]}
      fields={fields}
      createDefaults={{ shift: "day", hc_hours: "8", ot_hours: "0" }}
      canCreate
      canEdit={isStaff}
      canDelete={isAdmin}
      createLabel="Ghi công"
    />
  );
}
