/**
 * HTTP client duy nhất của app: gắn Bearer token + X-Company-Key, chuẩn hoá lỗi.
 */
import { companyKey, getAccessToken } from "@/auth/session";
import { API_URL } from "@/lib/config";

export type Query = Record<string, string | number | boolean | null | undefined>;

export type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  query?: Query;
  body?: unknown;
  /** Không gửi X-Company-Key (vd /api/me/) */
  noCompany?: boolean;
  signal?: AbortSignal;
};

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly data: unknown,
  ) {
    super(ApiError.messageOf(status, data));
  }

  /** Lỗi theo field từ DRF: { field: ["msg"] } */
  get fieldErrors(): Record<string, string> {
    if (!this.data || typeof this.data !== "object") return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(this.data as Record<string, unknown>)) {
      if (k === "detail") continue;
      out[k] = Array.isArray(v) ? v.join(" ") : String(v);
    }
    return out;
  }

  static messageOf(status: number, data: unknown): string {
    if (data && typeof data === "object") {
      const d = data as Record<string, unknown>;
      if (typeof d.detail === "string") return d.detail;
      const first = Object.entries(d)[0];
      if (first) return `${first[0]}: ${Array.isArray(first[1]) ? first[1].join(" ") : String(first[1])}`;
    }
    if (status === 0) return "Không kết nối được máy chủ.";
    if (status === 401) return "Phiên đăng nhập đã hết hạn.";
    if (status === 403) return "Bạn không có quyền thực hiện thao tác này.";
    if (status === 404) return "Không tìm thấy dữ liệu.";
    return `Lỗi máy chủ (${status}).`;
  }
}

export function buildUrl(path: string, query?: Query): string {
  const url = new URL(`${API_URL}${path}`);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  return url.toString();
}

export async function authHeaders(noCompany = false): Promise<Headers> {
  const headers = new Headers();
  const token = await getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const key = companyKey.get();
  if (key && !noCompany) headers.set("X-Company-Key", key);
  return headers;
}

/** Sự kiện để AuthProvider đưa người dùng về trang đăng nhập khi 401. */
export const UNAUTHORIZED_EVENT = "autojob:unauthorized";

export async function http<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers = await authHeaders(opts.noCompany);
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) {
    body = opts.body;
  } else if (opts.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(opts.body);
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), { method: opts.method ?? "GET", headers, body, signal: opts.signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, null);
  }

  if (res.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  if (res.status === 204) return undefined as T;
  const isJson = res.headers.get("content-type")?.includes("json");
  const data = isJson ? await res.json() : await res.text();
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

/** Tải file có kiểm tra quyền (không dùng link trực tiếp được vì cần header). */
export async function downloadFile(path: string, filename: string): Promise<void> {
  const res = await fetch(buildUrl(path), { headers: await authHeaders() });
  if (!res.ok) throw new ApiError(res.status, await res.text());
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

/** POST rồi tải file trả về (vd xuất backup). Tên file lấy từ Content-Disposition nếu server cho đọc. */
export async function postDownload(path: string, body: unknown, fallbackName: string): Promise<void> {
  const headers = await authHeaders();
  const isForm = body instanceof FormData;
  if (!isForm) headers.set("Content-Type", "application/json");
  const res = await fetch(buildUrl(path), { method: "POST", headers, body: isForm ? body : JSON.stringify(body) });
  if (res.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  if (!res.ok) {
    const isJson = res.headers.get("content-type")?.includes("json");
    throw new ApiError(res.status, isJson ? await res.json() : await res.text());
  }
  const name = /filename="?([^";]+)"?/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Lấy blob URL để hiển thị ảnh cần quyền (vd ảnh CCCD). Nhớ URL.revokeObjectURL khi xong. */
export async function fetchBlob(path: string): Promise<Blob> {
  const res = await fetch(buildUrl(path), { headers: await authHeaders() });
  if (!res.ok) throw new ApiError(res.status, null);
  return res.blob();
}

export async function fetchObjectUrl(path: string): Promise<string> {
  return URL.createObjectURL(await fetchBlob(path));
}
