import { useState } from "react";

import { api, type AttendanceItem, type ImportBatch, type ListParams, type SalaryItem, type SalaryLine } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { Button, Modal, PageHeader, Tabs } from "@/components/ui";
import { dateTime, money } from "@/lib/format";

import { ImportPanel } from "./ImportPanel";

function lineLabel(l: SalaryLine) {
  return l.label ?? l.name ?? "";
}
function lineValue(l: SalaryLine) {
  return l.amount ?? l.value ?? "";
}

function KeyValue({ data }: { data: Record<string, unknown> | null }) {
  if (!data) return <p className="text-sm text-muted-foreground">—</p>;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
      {Object.entries(data).map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="text-right font-medium">{typeof v === "number" ? money(v) : String(v ?? "")}</dd>
        </div>
      ))}
    </dl>
  );
}

function Lines({ title, lines }: { title: string; lines: SalaryLine[] | null }) {
  if (!lines?.length) return null;
  return (
    <div>
      <h3 className="mb-1 text-sm font-semibold text-foreground">{title}</h3>
      <table className="w-full text-sm">
        <tbody>
          {lines.map((l, i) => (
            <tr key={i} className="border-t border-border/60">
              <td className="py-1 text-muted-foreground">{lineLabel(l)}</td>
              <td className="py-1 text-right">{typeof lineValue(l) === "number" ? money(lineValue(l)) : String(lineValue(l))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Bảng check lương (dùng cả trong chi tiết NLĐ). */
export function SalaryItemsTable({ params }: { params?: ListParams }) {
  const { isWorker } = useAuth();
  const [open, setOpen] = useState<SalaryItem | null>(null);
  return (
    <>
      <ResourcePage<SalaryItem>
        embedded
        searchable={false}
        title="Check lương"
        resource={api.salaryItems}
        params={params}
        defaultOrdering="-month"
        filters={isWorker || params?.worker ? [] : [{ name: "batch", label: "Đợt", resource: api.salaryBatches, optionLabel: (b: ImportBatch) => `${b.month} · đợt ${b.round_no}` }]}
        columns={[
          { key: "month", header: "Tháng", sortable: true, render: (s) => `${s.month} · đợt ${s.round_no}` },
          ...(isWorker ? [] : [{ key: "worker", header: "Người lao động", render: (s: SalaryItem) => s.worker_label }]),
          { key: "totals", header: "Tổng", render: (s) => <span className="text-xs text-muted-foreground">{Object.keys(s.totals ?? {}).length} mục</span> },
        ]}
        rowActions={(s) => (
          <Button size="sm" variant="secondary" onClick={() => setOpen(s)}>
            Xem
          </Button>
        )}
      />
      <Modal open={!!open} onClose={() => setOpen(null)} title={`Phiếu lương ${open?.month ?? ""} · đợt ${open?.round_no ?? ""}`} size="lg">
        {open && (
          <div className="space-y-4">
            <KeyValue data={open.personal} />
            <Lines title="Lương" lines={open.wage_lines} />
            <Lines title="Phụ cấp" lines={open.allowance_lines} />
            <Lines title="Khấu trừ" lines={open.deduction_lines} />
            <div className="rounded-lg bg-muted/50 p-3">
              <h3 className="mb-1 text-sm font-semibold">Tổng</h3>
              <KeyValue data={open.totals} />
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

/** Bảng check công (dùng cả trong chi tiết NLĐ). */
export function AttendanceItemsTable({ params }: { params?: ListParams }) {
  const { isWorker } = useAuth();
  const [open, setOpen] = useState<AttendanceItem | null>(null);
  const columns = open?.rows?.length ? Object.keys(open.rows[0]) : [];
  return (
    <>
      <ResourcePage<AttendanceItem>
        embedded
        searchable={false}
        title="Check công"
        resource={api.attendanceItems}
        params={params}
        defaultOrdering="-month"
        filters={isWorker || params?.worker ? [] : [{ name: "batch", label: "Đợt", resource: api.attendanceBatches, optionLabel: (b: ImportBatch) => `${b.month} · đợt ${b.round_no}` }]}
        columns={[
          { key: "month", header: "Tháng", sortable: true, render: (s) => `${s.month} · đợt ${s.round_no}` },
          ...(isWorker ? [] : [{ key: "worker", header: "Người lao động", render: (s: AttendanceItem) => s.worker_label }]),
          { key: "rows", header: "Số ngày", render: (s) => s.rows?.length ?? 0 },
        ]}
        rowActions={(s) => (
          <Button size="sm" variant="secondary" onClick={() => setOpen(s)}>
            Xem
          </Button>
        )}
      />
      <Modal open={!!open} onClose={() => setOpen(null)} title={`Bảng công ${open?.month ?? ""}`} size="xl">
        {open && (
          <div className="space-y-4">
            <KeyValue data={open.summary} />
            <div className="max-h-[60vh] overflow-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-muted/50">
                  <tr>{columns.map((c) => <th key={c} className="px-2 py-1 text-left">{c}</th>)}</tr>
                </thead>
                <tbody>
                  {open.rows?.map((r, i) => (
                    <tr key={i} className="border-t border-border/60">
                      {columns.map((c) => <td key={c} className="px-2 py-1">{String(r[c] ?? "")}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

function BatchesTable({ kind }: { kind: "attendance" | "salary" }) {
  const { isAdmin } = useAuth();
  return (
    <>
      {isAdmin && <ImportPanel kind={kind} />}
      <ResourcePage<ImportBatch>
        embedded
        searchable={false}
        title="Đợt nhập"
        resource={kind === "attendance" ? api.attendanceBatches : api.salaryBatches}
        defaultOrdering="-month"
        columns={[
          { key: "month", header: "Tháng", sortable: true },
          { key: "round_no", header: "Đợt" },
          { key: "total_users", header: "Số NLĐ" },
          { key: "total_rows", header: "Số dòng" },
          { key: "source_file", header: "File nguồn", render: (b) => b.source_file_label ?? "—" },
          { key: "created_at", header: "Ngày nhập", render: (b) => dateTime(b.created_at) },
          { key: "note", header: "Ghi chú" },
        ]}
        fields={[
          { name: "month", label: "Tháng (YYYY-MM)", required: true, placeholder: "2026-12" },
          { name: "round_no", label: "Đợt", type: "number", required: true },
          { name: "note", label: "Ghi chú", type: "textarea" },
        ]}
        canEdit={isAdmin}
        canDelete={isAdmin}
      />
    </>
  );
}

type Tab = "attendance" | "salary" | "attendance-batches" | "salary-batches";

export default function PayrollPage() {
  const { isWorker } = useAuth();
  const [tab, setTab] = useState<Tab>("salary");
  return (
    <div>
      <PageHeader
        title="Check công / lương"
        description={isWorker ? "Bảng công và phiếu lương của bạn theo từng tháng" : "Dữ liệu chấm công, bảng lương nhập từ Excel theo đợt"}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "salary", label: "Check lương" },
          { value: "attendance", label: "Check công" },
          ...(isWorker
            ? []
            : [
                { value: "salary-batches" as const, label: "Đợt nhập lương" },
                { value: "attendance-batches" as const, label: "Đợt nhập công" },
              ]),
        ]}
      />
      {tab === "salary" && <SalaryItemsTable />}
      {tab === "attendance" && <AttendanceItemsTable />}
      {tab === "salary-batches" && <BatchesTable kind="salary" />}
      {tab === "attendance-batches" && <BatchesTable kind="attendance" />}
    </div>
  );
}
