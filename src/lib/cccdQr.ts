/**
 * Đọc QR trên CCCD gắn chip (AJ-208) — rút gọn từ `lib/cccd-qr.ts` bản gốc.
 * Chuỗi QR: `CCCD|CMND cũ|Họ tên|ddmmyyyy sinh|Giới tính|Địa chỉ|ddmmyyyy cấp`.
 * Quét ảnh: BarcodeDetector của trình duyệt (nếu có) rồi tới jsQR, thử ảnh gốc + các vùng góc / giữa, nhiều cỡ.
 */
import jsQR from "jsqr";

export type CccdData = {
  cccd: string;
  oldIdentity: string;
  fullName: string;
  dateOfBirth: string; // yyyy-mm-dd
  gender: string;
  address: string;
  issuedDate: string; // yyyy-mm-dd
};

const clean = (text: string) =>
  text
    .split("\u0000")
    .join("")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .trim();

/** ddmmyyyy | dd/mm/yyyy | dd-mm-yyyy | yyyy-mm-dd → yyyy-mm-dd ("" nếu sai). */
export function toIsoDate(value: string | undefined): string {
  const v = (value ?? "").trim();
  let d: string, m: string, y: string;
  let match: RegExpExecArray | null;
  if ((match = /^(\d{2})(\d{2})(\d{4})$/.exec(v))) [, d, m, y] = match;
  else if ((match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v))) [, d, m, y] = match;
  else if ((match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v))) [, y, m, d] = match;
  else return "";
  const iso = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const dt = new Date(`${iso}T00:00:00`);
  return Number.isNaN(dt.getTime()) || dt.getDate() !== Number(d) ? "" : iso;
}

export function parseCccdQrText(text: string): CccdData | null {
  const parts = clean(text).replace(/[\r\n]+/g, "").split("|").map((p) => p.trim());
  if (parts.length < 6) return null;
  const data: CccdData = {
    cccd: parts[0].replace(/\D/g, ""),
    oldIdentity: (parts[1] ?? "").replace(/\D/g, ""),
    fullName: parts[2] ?? "",
    dateOfBirth: toIsoDate(parts[3]),
    gender: parts[4] ?? "",
    address: parts[5] ?? "",
    issuedDate: toIsoDate(parts[6]),
  };
  return data.cccd.length === 12 && data.fullName ? data : null;
}

const LABELS: Record<string, keyof CccdData> = {
  "so cccd": "cccd",
  cccd: "cccd",
  "so cmnd": "oldIdentity",
  cmnd: "oldIdentity",
  "ho va ten": "fullName",
  "ho ten": "fullName",
  "ngay sinh": "dateOfBirth",
  "gioi tinh": "gender",
  "noi thuong tru": "address",
  "dia chi thuong tru": "address",
  "thuong tru": "address",
  "ngay cap cccd": "issuedDate",
  "ngay cap": "issuedDate",
};
const normLabel = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[Đđ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Chuỗi QR, hoặc văn bản dạng "Số CCCD: …\nHọ và tên: …" (app đọc chip thường cho copy kiểu này). */
export function parseCccdText(text: string): CccdData | null {
  const t = clean(text).replace(/\r\n?/g, "\n");
  if (!t) return null;
  if (t.includes("|")) return parseCccdQrText(t);
  const values: Partial<Record<keyof CccdData, string>> = {};
  let active: keyof CccdData | null = null;
  for (const raw of t.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^([^:：]+?)\s*[:：]\s*(.*)$/.exec(line);
    if (m) {
      active = LABELS[normLabel(m[1])] ?? null;
      if (active) values[active] = m[2].trim();
    } else if (active) values[active] = [values[active], line].filter(Boolean).join(" ");
  }
  const cccd = values.cccd?.replace(/\D/g, "") ?? "";
  if (cccd.length !== 12 || !values.fullName) return null;
  return {
    cccd,
    oldIdentity: values.oldIdentity?.replace(/\D/g, "") ?? "",
    fullName: values.fullName.trim(),
    dateOfBirth: toIsoDate(values.dateOfBirth),
    gender: values.gender?.trim() ?? "",
    address: values.address?.trim() ?? "",
    issuedDate: toIsoDate(values.issuedDate),
  };
}

type Detector = { detect: (s: CanvasImageSource) => Promise<{ rawValue?: string }[]> };

async function nativeDetector(): Promise<Detector | null> {
  const Ctor = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  if (!Ctor) return null;
  try {
    return new Ctor({ formats: ["qr_code"] });
  } catch {
    return null;
  }
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Không đọc được ảnh."));
    };
    img.src = url;
  });
}

/** Vùng thử (tỉ lệ ảnh): cả ảnh, 4 góc (QR CCCD nằm góc trên phải), nửa trên. */
const REGIONS = [
  [0, 0, 1, 1],
  [0.5, 0, 0.5, 0.6],
  [0, 0, 0.5, 0.6],
  [0.5, 0.4, 0.5, 0.6],
  [0, 0.4, 0.5, 0.6],
  [0, 0, 1, 0.6],
] as const;
const SIZES = [1000, 1600, 700];

/** Quét QR CCCD trong ảnh; null nếu không thấy QR hợp lệ. */
export async function scanCccdFromImage(file: File): Promise<CccdData | null> {
  const img = await loadImage(file);
  const detector = await nativeDetector();
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  for (const size of SIZES) {
    for (const [rx, ry, rw, rh] of REGIONS) {
      const sx = rx * img.naturalWidth,
        sy = ry * img.naturalHeight,
        sw = rw * img.naturalWidth,
        sh = rh * img.naturalHeight;
      const scale = Math.min(3, size / Math.max(sw, sh));
      canvas.width = Math.round(sw * scale);
      canvas.height = Math.round(sh * scale);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      if (detector) {
        try {
          for (const r of await detector.detect(canvas)) {
            const data = r.rawValue ? parseCccdQrText(r.rawValue) : null;
            if (data) return data;
          }
        } catch {
          /* thử jsQR */
        }
      }
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: "attemptBoth" });
      const data = code?.data ? parseCccdQrText(code.data) : null;
      if (data) return data;
      await new Promise((r) => setTimeout(r, 0)); // nhường UI
    }
  }
  return null;
}
