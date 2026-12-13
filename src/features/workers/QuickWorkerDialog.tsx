import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { LuClipboardPaste, LuScanLine, LuUserPlus } from "react-icons/lu";

import { api, ApiError, http } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { RelationSelect } from "@/components/resource/RelationSelect";
import { Button, ErrorBox, Field, Input, Modal, Select, Textarea } from "@/components/ui";
import { parseCccdText, scanCccdFromImage, type CccdData } from "@/lib/cccdQr";
import { prepareUpload } from "@/lib/image";
import { BANK_NAMES } from "@/lib/vietqr";

type Form = Record<
  | "full_name" | "phone" | "cccd" | "date_of_birth" | "cccd_issue_date" | "gender" | "address"
  | "bank_name" | "bank_account_number" | "bank_account_name"
  | "factory" | "main_house" | "recruiter_staff" | "join_date" | "employee_code" | "note",
  string
>;
type Created = { worker: number; uid: string; history_uid: string };

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const EMPTY: Form = {
  full_name: "", phone: "", cccd: "", date_of_birth: "", cccd_issue_date: "", gender: "", address: "",
  bank_name: "", bank_account_number: "", bank_account_name: "",
  factory: "", main_house: "", recruiter_staff: "", join_date: today(), employee_code: "", note: "",
};

/** Viết hoa chữ cái đầu mỗi từ (QR CCCD trả họ tên in hoa). */
const titleCase = (s: string) => s.toLocaleLowerCase("vi").replace(/(^|\s)(\p{L})/gu, (_, a, b: string) => a + b.toLocaleUpperCase("vi"));

function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || !error.data || typeof error.data !== "object") return {};
  return Object.fromEntries(
    Object.entries(error.data as Record<string, unknown>).map(([k, v]) => [k, Array.isArray(v) ? String(v[0]) : String(v)]),
  );
}

function ImagePick({ label, file, onChange }: { label: string; file: File | null; onChange: (f: File | null) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <label className="flex h-28 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500 hover:bg-slate-100">
      {url ? <img src={url} alt={label} className="h-full w-full object-contain" /> : <span>{label}</span>}
      <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
    </label>
  );
}

/** AJ-208: tạo nhanh hồ sơ NLĐ + ảnh CCCD + lịch sử đi làm (như QuickWorkerAccountDialog bản gốc). */
export function QuickWorkerDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState<Form>(EMPTY);
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [paste, setPaste] = useState("");
  const [scanMsg, setScanMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const fill = (d: CccdData) => {
    setForm((f) => ({
      ...f,
      cccd: d.cccd,
      full_name: titleCase(d.fullName),
      date_of_birth: d.dateOfBirth || f.date_of_birth,
      cccd_issue_date: d.issuedDate || f.cccd_issue_date,
      gender: d.gender || f.gender,
      address: d.address || f.address,
    }));
    setScanMsg({ ok: true, text: `Đã điền theo CCCD ${d.cccd}. Kiểm tra lại trước khi lưu.` });
  };

  async function scan(file: File) {
    setScanning(true);
    setScanMsg(null);
    try {
      const d = await scanCccdFromImage(file);
      if (d) fill(d);
      else setScanMsg({ ok: false, text: "Không đọc được QR trong ảnh — chụp rõ, đủ sáng góc có mã QR, hoặc dán chuỗi QR." });
    } catch {
      setScanMsg({ ok: false, text: "Không đọc được ảnh." });
    } finally {
      setScanning(false);
    }
  }

  const save = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => v && fd.append(k, v));
      if (front) fd.append("front_image", await prepareUpload(front));
      if (back) fd.append("back_image", await prepareUpload(back));
      return http<Created>("/api/workers/quick-create/", { method: "POST", body: fd });
    },
    onSuccess: (res) => {
      qc.invalidateQueries();
      close();
      navigate(`/lao-dong/${res.worker}`);
    },
  });
  const errs = fieldErrors(save.error);
  const general = save.error && !Object.keys(errs).some((k) => k in EMPTY) ? save.error : null;

  function close() {
    setForm({ ...EMPTY, join_date: today() });
    setFront(null);
    setBack(null);
    setPaste("");
    setScanMsg(null);
    save.reset();
    onClose();
  }

  const text = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label} error={errs[k]}>
      <Input value={form[k]} onChange={(e) => set(k, e.target.value)} {...props} />
    </Field>
  );

  return (
    <Modal
      open={open}
      onClose={close}
      title="Tạo nhanh hồ sơ người lao động"
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Huỷ
          </Button>
          <Button icon={<LuUserPlus />} loading={save.isPending} onClick={() => save.mutate()}>
            Tạo hồ sơ + báo đi làm
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <section>
          <h3 className="mb-2 text-sm font-semibold">1. Ảnh CCCD</h3>
          <div className="grid grid-cols-2 gap-3">
            <ImagePick
              label="Mặt trước (có QR)"
              file={front}
              onChange={(f) => {
                setFront(f);
                if (f) void scan(f);
              }}
            />
            <ImagePick label="Mặt sau" file={back} onChange={setBack} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {front && (
              <Button size="sm" variant="secondary" icon={<LuScanLine />} loading={scanning} onClick={() => scan(front)}>
                Quét lại QR
              </Button>
            )}
            <Input
              className="min-w-48 flex-1"
              placeholder="hoặc dán chuỗi QR / thông tin CCCD đã copy"
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
            />
            <Button
              size="sm"
              variant="secondary"
              icon={<LuClipboardPaste />}
              disabled={!paste.trim()}
              onClick={() => {
                const d = parseCccdText(paste);
                if (d) fill(d);
                else setScanMsg({ ok: false, text: "Chuỗi không đúng định dạng QR CCCD." });
              }}
            >
              Điền
            </Button>
          </div>
          {scanning && <p className="mt-1 text-xs text-slate-500">Đang đọc QR…</p>}
          {scanMsg && <p className={`mt-1 text-xs ${scanMsg.ok ? "text-emerald-700" : "text-amber-700"}`}>{scanMsg.text}</p>}
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold">2. Thông tin cá nhân</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {text("full_name", "Họ tên *")}
            {text("phone", "Số điện thoại *", { inputMode: "numeric", placeholder: "10 số" })}
            {text("cccd", "Số CCCD *", { inputMode: "numeric", placeholder: "12 số" })}
            {text("date_of_birth", "Ngày sinh *", { type: "date" })}
            {text("cccd_issue_date", "Ngày cấp CCCD *", { type: "date" })}
            <Field label="Giới tính" error={errs.gender}>
              <Select value={form.gender} onChange={(e) => set("gender", e.target.value)} className="w-full">
                <option value="">—</option>
                <option>Nam</option>
                <option>Nữ</option>
                <option>Khác</option>
              </Select>
            </Field>
            <div className="sm:col-span-2 lg:col-span-3">{text("address", "Địa chỉ thường trú *")}</div>
            {text("bank_name", "Ngân hàng", { list: "dl-bank-quick", autoComplete: "off" })}
            <datalist id="dl-bank-quick">{BANK_NAMES.map((b) => <option key={b} value={b} />)}</datalist>
            {text("bank_account_number", "Số tài khoản")}
            {text("bank_account_name", "Chủ tài khoản")}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold">3. Đi làm</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Nhà máy *" error={errs.factory}>
              <RelationSelect resource={api.factories} value={form.factory} onChange={(v) => set("factory", v)} className="w-full" />
            </Field>
            {text("join_date", "Ngày vào làm *", { type: "date" })}
            {text("employee_code", "Mã NV tại nhà máy")}
            <Field label="Nhà chính" error={errs.main_house}>
              <RelationSelect resource={api.recruitmentEntities} value={form.main_house} onChange={(v) => set("main_house", v)} className="w-full" />
            </Field>
            {isAdmin && (
              <Field label="Người tuyển" hint="Để trống nếu không có" error={errs.recruiter_staff}>
                <RelationSelect
                  resource={api.members}
                  params={{ role: "staff" }}
                  value={form.recruiter_staff}
                  onChange={(v) => set("recruiter_staff", v)}
                  className="w-full"
                />
              </Field>
            )}
            <div className="sm:col-span-2 lg:col-span-3">
              <Field label="Ghi chú">
                <Textarea rows={2} value={form.note} onChange={(e) => set("note", e.target.value)} />
              </Field>
            </div>
          </div>
        </section>
        {general && <ErrorBox error={general} />}
      </div>
    </Modal>
  );
}
