import { useEffect, useRef, useState } from "react";
import { LuDownload, LuExternalLink } from "react-icons/lu";

import { api, downloadFile, fetchBlob, type CompanyFile } from "@/api";
import { Button, Modal, Spinner } from "@/components/ui";
import { cn } from "@/lib/cn";
import { extOf, fileKind } from "./fileKinds";

/** File lớn hơn mức này thì không đọc trong trình duyệt (xlsx/docx giải nén trong RAM). */
const MAX_PARSE_BYTES = 20 * 1024 * 1024;
const MAX_SHEET_ROWS = 1000;

type Cell = string | number | boolean | Date | null;
type Sheet = { name: string; rows: Cell[][] };

type Loaded =
  | { type: "url"; url: string; noOpen?: boolean } // ảnh / pdf; SVG không mở tab riêng (có thể chứa script)
  | { type: "sheets"; sheets: Sheet[] }
  | { type: "docx"; blob: Blob }
  | { type: "html"; html: string } // markdown đã làm sạch
  | { type: "text"; text: string };

export function FilePreviewModal({ file, onClose }: { file: CompanyFile | null; onClose: () => void }) {
  const [state, setState] = useState<{ loading: boolean; error?: string; data?: Loaded }>({ loading: false });
  const [sheetIdx, setSheetIdx] = useState(0);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let objectUrl: string | undefined;
    setState({ loading: true });
    setSheetIdx(0);
    (async () => {
      const kind = fileKind(file.original_name, file.content_type);
      const ext = extOf(file.original_name);
      if (kind !== "image" && kind !== "pdf" && file.size > MAX_PARSE_BYTES) {
        throw new Error("File quá lớn để xem trước, hãy tải về.");
      }
      const blob = await fetchBlob(api.files.inlinePath(file.id));
      if (kind === "image" || kind === "pdf") {
        // ép đúng MIME để iframe/img hiển thị thay vì tải về
        const typed = new Blob([blob], { type: kind === "pdf" ? "application/pdf" : file.content_type || blob.type });
        objectUrl = URL.createObjectURL(typed);
        const svg = ext === "svg" || /svg/i.test(file.content_type || blob.type);
        return { type: "url", url: objectUrl, noOpen: svg } as Loaded;
      }
      if (kind === "sheet" && ext === "csv") return { type: "sheets", sheets: [{ name: "CSV", rows: parseCsv(await blob.text()) }] } as Loaded;
      if (kind === "sheet") {
        const { default: readXlsxFile } = await import("read-excel-file/browser");
        const sheets = await readXlsxFile(blob);
        return { type: "sheets", sheets: sheets.map((s) => ({ name: s.sheet, rows: s.data as Cell[][] })) } as Loaded;
      }
      if (kind === "doc") return { type: "docx", blob } as Loaded;
      if (kind === "markdown") {
        const [{ marked }, { default: DOMPurify }] = await Promise.all([import("marked"), import("dompurify")]);
        const html = DOMPurify.sanitize(await marked.parse(await blob.text()));
        return { type: "html", html } as Loaded;
      }
      return { type: "text", text: await blob.text() } as Loaded;
    })()
      .then((data) => !cancelled && setState({ loading: false, data }))
      .catch((e: unknown) => !cancelled && setState({ loading: false, error: e instanceof Error ? e.message : "Không đọc được file." }));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  if (!file) return null;
  const data = state.data;
  return (
    <Modal
      open
      size="2xl"
      title={file.original_name}
      onClose={onClose}
      footer={
        <>
          {data?.type === "url" && !data.noOpen && (
            <Button variant="secondary" icon={<LuExternalLink />} onClick={() => window.open(data.url, "_blank", "noopener")}>
              Mở tab mới
            </Button>
          )}
          <Button icon={<LuDownload />} onClick={() => void downloadFile(api.files.downloadPath(file.id), file.original_name)}>
            Tải về
          </Button>
        </>
      }
    >
      {state.loading && (
        <div className="flex h-60 items-center justify-center">
          <Spinner />
        </div>
      )}
      {state.error && <p className="py-10 text-center text-sm text-slate-500">{state.error}</p>}
      {data?.type === "url" &&
        (fileKind(file.original_name, file.content_type) === "pdf" ? (
          <iframe title={file.original_name} src={data.url} className="h-[72dvh] w-full rounded-md border border-slate-200" />
        ) : (
          <img src={data.url} alt={file.original_name} className="mx-auto max-h-[72dvh] object-contain" />
        ))}
      {data?.type === "sheets" && <SheetView sheets={data.sheets} index={sheetIdx} onIndex={setSheetIdx} />}
      {data?.type === "docx" && <DocxView blob={data.blob} />}
      {data?.type === "html" && <div className={MARKDOWN} dangerouslySetInnerHTML={{ __html: data.html }} />}
      {data?.type === "text" && (
        <pre className="max-h-[72dvh] overflow-auto whitespace-pre-wrap break-words rounded-md bg-slate-50 p-3 font-mono text-xs text-slate-800">
          {data.text}
        </pre>
      )}
    </Modal>
  );
}

function SheetView({ sheets, index, onIndex }: { sheets: Sheet[]; index: number; onIndex: (i: number) => void }) {
  const sheet = sheets[index];
  if (!sheet) return <p className="py-10 text-center text-sm text-slate-500">File không có sheet nào.</p>;
  const rows = sheet.rows.slice(0, MAX_SHEET_ROWS);
  const cols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  return (
    <div>
      {sheets.length > 1 && (
        <div className="mb-2 flex gap-1 overflow-x-auto">
          {sheets.map((s, i) => (
            <button
              key={s.name + i}
              onClick={() => onIndex(i)}
              className={cn(
                "shrink-0 rounded-md px-2.5 py-1 text-xs font-medium",
                i === index ? "bg-emerald-50 text-emerald-700" : "text-slate-600 hover:bg-slate-100",
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
      <div className="max-h-[68dvh] overflow-auto rounded-md border border-slate-200">
        <table className="border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-slate-100">
            <tr>
              <th className="sticky left-0 z-10 border-r border-b border-slate-200 bg-slate-100 px-2 py-1 text-slate-400" />
              {Array.from({ length: cols }, (_, c) => (
                <th key={c} className="border-r border-b border-slate-200 px-2 py-1 font-medium text-slate-500">
                  {colName(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="sticky left-0 border-r border-b border-slate-200 bg-slate-50 px-2 py-1 text-right text-slate-400">{i + 1}</td>
                {Array.from({ length: cols }, (_, c) => (
                  <td key={c} className={cn("max-w-72 truncate border-r border-b border-slate-100 px-2 py-1 text-slate-800", typeof r[c] === "number" && "text-right tabular-nums")}>
                    {formatCell(r[c] ?? null)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sheet.rows.length > MAX_SHEET_ROWS && (
        <p className="mt-2 text-xs text-slate-500">
          Đang hiện {MAX_SHEET_ROWS}/{sheet.rows.length} dòng đầu — tải về để xem đầy đủ.
        </p>
      )}
    </div>
  );
}

function DocxView({ blob }: { blob: Blob }) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string>();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    import("docx-preview")
      .then(({ renderAsync }) => !cancelled && renderAsync(blob, el, undefined, { className: "docx", inWrapper: true, breakPages: true }))
      .catch(() => !cancelled && setError("Không hiển thị được file Word này — hãy tải về."));
    return () => {
      cancelled = true;
      el.innerHTML = "";
    };
  }, [blob]);
  return (
    <>
      {error && <p className="py-10 text-center text-sm text-slate-500">{error}</p>}
      {/* docx-preview tự vẽ trang A4 trên nền xám; thu nhỏ trên màn hẹp bằng overflow-auto */}
      <div ref={ref} className="max-h-[72dvh] overflow-auto rounded-md [&_.docx-wrapper]:p-4" />
    </>
  );
}

const MARKDOWN = cn(
  "max-w-none text-sm leading-relaxed text-slate-800",
  "[&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold",
  "[&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:font-semibold [&_p]:my-2 [&_a]:text-brand-600 [&_a]:underline",
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5",
  "[&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs",
  "[&_pre]:my-2 [&_pre]:overflow-auto [&_pre]:rounded-md [&_pre]:bg-slate-900 [&_pre]:p-3 [&_pre]:text-slate-100 [&_pre_code]:bg-transparent [&_pre_code]:p-0",
  "[&_blockquote]:my-2 [&_blockquote]:border-l-4 [&_blockquote]:border-slate-200 [&_blockquote]:pl-3 [&_blockquote]:text-slate-600",
  "[&_table]:my-2 [&_table]:border-collapse [&_td]:border [&_td]:border-slate-200 [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-slate-200 [&_th]:bg-slate-50 [&_th]:px-2 [&_th]:py-1",
  "[&_hr]:my-4 [&_hr]:border-slate-200 [&_img]:max-w-full",
);

function colName(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

function formatCell(v: Cell): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toLocaleDateString("vi-VN");
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") return Number.isInteger(v) ? v.toLocaleString("vi-VN") : v.toLocaleString("vi-VN", { maximumFractionDigits: 4 });
  return v;
}

/** CSV đơn giản: hỗ trợ "..." có dấu phẩy/xuống dòng và "" thoát dấu nháy; tự nhận , hoặc ; */
function parseCsv(text: string): Cell[][] {
  const firstLine = text.slice(0, text.indexOf("\n") >>> 0);
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: Cell[][] = [];
  let row: Cell[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length && rows.length <= MAX_SHEET_ROWS; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
