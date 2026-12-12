import type { IconType } from "react-icons";
import {
  LuFile,
  LuFileArchive,
  LuFileAudio,
  LuFileCode,
  LuFileImage,
  LuFileSpreadsheet,
  LuFileText,
  LuFileType,
  LuFileVideo,
  LuPresentation,
} from "react-icons/lu";

import { cn } from "@/lib/cn";

export type FileKind = "image" | "pdf" | "sheet" | "doc" | "slide" | "markdown" | "text" | "code" | "archive" | "video" | "audio" | "other";

const BY_EXT: Record<string, FileKind> = {
  png: "image", jpg: "image", jpeg: "image", gif: "image", webp: "image", bmp: "image", svg: "image", heic: "image",
  pdf: "pdf",
  xlsx: "sheet", xlsm: "sheet", xls: "sheet", ods: "sheet", csv: "sheet",
  docx: "doc", doc: "doc", odt: "doc", rtf: "doc",
  pptx: "slide", ppt: "slide", odp: "slide",
  md: "markdown", markdown: "markdown",
  txt: "text", log: "text",
  json: "code", xml: "code", html: "code", js: "code", ts: "code", py: "code", sql: "code", yml: "code", yaml: "code",
  zip: "archive", rar: "archive", "7z": "archive", gz: "archive", tar: "archive",
  mp4: "video", mov: "video", avi: "video", mkv: "video", webm: "video",
  mp3: "audio", wav: "audio", m4a: "audio", ogg: "audio",
};

export const extOf = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

export function fileKind(name: string, contentType = ""): FileKind {
  const byExt = BY_EXT[extOf(name)];
  if (byExt) return byExt;
  if (contentType.startsWith("image/")) return "image";
  if (contentType === "application/pdf") return "pdf";
  if (contentType.startsWith("video/")) return "video";
  if (contentType.startsWith("audio/")) return "audio";
  if (contentType.startsWith("text/")) return "text";
  return "other";
}

const STYLE: Record<FileKind, { icon: IconType; className: string }> = {
  image: { icon: LuFileImage, className: "bg-violet-50 text-violet-600" },
  pdf: { icon: LuFileType, className: "bg-red-50 text-red-600" },
  sheet: { icon: LuFileSpreadsheet, className: "bg-emerald-50 text-emerald-600" },
  doc: { icon: LuFileText, className: "bg-blue-50 text-blue-600" },
  slide: { icon: LuPresentation, className: "bg-orange-50 text-orange-600" },
  markdown: { icon: LuFileText, className: "bg-slate-100 text-slate-700" },
  text: { icon: LuFileText, className: "bg-slate-100 text-slate-600" },
  code: { icon: LuFileCode, className: "bg-cyan-50 text-cyan-700" },
  archive: { icon: LuFileArchive, className: "bg-amber-50 text-amber-700" },
  video: { icon: LuFileVideo, className: "bg-pink-50 text-pink-600" },
  audio: { icon: LuFileAudio, className: "bg-fuchsia-50 text-fuchsia-600" },
  other: { icon: LuFile, className: "bg-slate-100 text-slate-500" },
};

/** Ô vuông nhỏ có icon theo loại file (dùng ở cột # của bảng Tài liệu). */
export function FileIcon({ name, contentType, className }: { name: string; contentType?: string; className?: string }) {
  const kind = fileKind(name, contentType);
  const { icon: Icon, className: tone } = STYLE[kind];
  return (
    <span title={extOf(name).toUpperCase() || "File"} className={cn("inline-flex size-6 items-center justify-center rounded-md", tone, className)}>
      <Icon className="size-3.5" />
    </span>
  );
}

/** Loại xem trước được ngay trong trình duyệt. xls/doc/ppt đời cũ thì không (thư viện chỉ đọc định dạng Office mới). */
export function canPreview(name: string, contentType = ""): boolean {
  const kind = fileKind(name, contentType);
  const ext = extOf(name);
  if (kind === "sheet") return ext === "xlsx" || ext === "xlsm" || ext === "csv";
  if (kind === "doc") return ext === "docx";
  return kind === "image" || kind === "pdf" || kind === "markdown" || kind === "text" || kind === "code";
}
