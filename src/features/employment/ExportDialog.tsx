import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { LuFileDown } from "react-icons/lu";

import { api, postDownload, useList } from "@/api";
import { Button, ErrorBox, Field, Input, Modal, Select, Spinner } from "@/components/ui";

const FROM_KEY = "aj.export.history_from";
const defaultFrom = () => {
  const saved = localStorage.getItem(FROM_KEY);
  if (saved && /^\d{4}-\d{2}-\d{2}$/.test(saved)) return saved;
  const d = new Date();
  d.setDate(d.getDate() - 90);
  return d.toISOString().slice(0, 10);
};

/** AJ-503: xuất Excel lịch sử đi làm (bản gốc StaffExcelExportDialog). */
export function ExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const factories = useList(api.factories, { page_size: 500, ordering: "name" });
  const [picked, setPicked] = useState<number[]>([]);
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState(defaultFrom);
  const [done, setDone] = useState<string | null>(null);

  const run = useMutation({
    mutationFn: (mode: "basic" | "full") =>
      postDownload("/api/exports/employment/", { factories: picked, status, history_from: from, mode }, "Lich_su_NLD.xlsx"),
    onMutate: () => setDone(null),
    onSuccess: () => setDone("Đã tải file. Bản sao được lưu trong Tài liệu → exports."),
  });
  const all = factories.data?.results ?? [];
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const ready = picked.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(from);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Xuất Excel lịch sử đi làm"
      size="lg"
      footer={
        <>
          <Button variant="secondary" icon={<LuFileDown />} disabled={!ready} loading={run.isPending && run.variables === "basic"} onClick={() => run.mutate("basic")}>
            Xuất cơ bản
          </Button>
          <Button icon={<LuFileDown />} disabled={!ready} loading={run.isPending && run.variables === "full"} onClick={() => run.mutate("full")}>
            Xuất đầy đủ
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Nhà máy ({picked.length} đã chọn)</span>
            <button type="button" disabled={!all.length} className="text-xs text-brand-700 hover:underline disabled:opacity-50" onClick={() => setPicked(picked.length === all.length ? [] : all.map((f) => f.id as number))}>
              {picked.length === all.length && all.length ? "Bỏ chọn tất cả" : "Chọn tất cả"}
            </button>
          </div>
          {factories.isLoading ? (
            <Spinner />
          ) : (
            <div className="grid max-h-56 gap-1 overflow-auto rounded-lg border border-slate-200 p-2 sm:grid-cols-2">
              {all.map((f) => (
                <label key={f.id} className="flex items-center gap-2 rounded px-1 py-0.5 hover:bg-slate-50">
                  <input type="checkbox" checked={picked.includes(f.id as number)} onChange={() => toggle(f.id as number)} />
                  <span className="truncate">{f.name}</span>
                </label>
              ))}
            </div>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Trạng thái lịch sử">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full">
              <option value="all">Tất cả</option>
              <option value="working">Đang làm</option>
              <option value="left">Đã nghỉ</option>
            </Select>
          </Field>
          <Field label="Lấy NLĐ còn làm hoặc nghỉ từ ngày" hint="Bỏ người đã nghỉ hẳn trước ngày này">
            <Input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                localStorage.setItem(FROM_KEY, e.target.value);
              }}
            />
          </Field>
        </div>
        {run.error && <ErrorBox error={run.error} />}
        {done && <p className="text-emerald-700">{done}</p>}
      </div>
    </Modal>
  );
}
