/**
 * Phiên đăng nhập: OAuth2 token (client `autojob-frontend`) + company key.
 * Đăng nhập ngay trên trang /login của app (POST /api/public/company-login/), không chuyển sang trang của backend.
 * Mặc định token ở sessionStorage (đóng tab là hết phiên); chọn "Ghi nhớ đăng nhập" thì ở localStorage
 * (giữ tới khi đăng xuất / refresh token hết hạn). Chế độ quản trị nền tảng luôn ở sessionStorage.
 * Không bao giờ lưu mật khẩu — mật khẩu do trình quản lý mật khẩu của trình duyệt giữ.
 */
import { API_URL, OAUTH_CLIENT_ID } from "@/lib/config";

const TOKEN_KEY = "autojob.tokens";
const COMPANY_KEY = "autojob.company_key";
const REMEMBER_KEY = "autojob.remember"; // {company, username} đã ghi nhớ

/** Phiên hiện tại đang ở kho nào (localStorage nếu đã chọn ghi nhớ). */
const store = () => (localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage);

type Tokens = { access_token: string; refresh_token: string; expires_at: number };
type TokenResponse = { access_token: string; refresh_token: string; expires_in: number };

export function saveTokens(data: TokenResponse, remember?: boolean) {
  const tokens: Tokens = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (data.expires_in - 30) * 1000,
  };
  const target = remember === undefined ? store() : remember ? localStorage : sessionStorage;
  (target === localStorage ? sessionStorage : localStorage).removeItem(TOKEN_KEY);
  target.setItem(TOKEN_KEY, JSON.stringify(tokens));
}

function loadTokens(): Tokens | null {
  const raw = store().getItem(TOKEN_KEY);
  return raw ? (JSON.parse(raw) as Tokens) : null;
}

export const hasSession = () => loadTokens() !== null;

export const companyKey = {
  get: () => store().getItem(COMPANY_KEY),
  set: (key: string) => store().setItem(COMPANY_KEY, key),
  clear: () => {
    sessionStorage.removeItem(COMPANY_KEY);
    localStorage.removeItem(COMPANY_KEY);
  },
};

let refreshing: Promise<string | null> | null = null;

async function refresh(tokens: Tokens): Promise<string | null> {
  if (!tokens.refresh_token) {
    // token chế độ quản trị nền tảng không có refresh token → hết hạn là thoát
    clearSession();
    return null;
  }
  const res = await fetch(`${API_URL}/o/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: tokens.refresh_token,
      client_id: OAUTH_CLIENT_ID,
    }),
  });
  if (!res.ok) {
    clearSession();
    return null;
  }
  const data = (await res.json()) as TokenResponse;
  saveTokens(data);
  return data.access_token;
}

/** Access token còn hạn (tự refresh). null = phải đăng nhập lại. */
export async function getAccessToken(): Promise<string | null> {
  const tokens = loadTokens();
  if (!tokens) return null;
  if (Date.now() < tokens.expires_at) return tokens.access_token;
  refreshing ??= refresh(tokens).finally(() => (refreshing = null));
  return refreshing;
}

export function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  companyKey.clear();
}

export async function revokeAndClear() {
  const tokens = loadTokens();
  clearSession();
  if (tokens) {
    await fetch(`${API_URL}/o/revoke_token/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: tokens.access_token, client_id: OAUTH_CLIENT_ID }),
    }).catch(() => undefined);
  }
}

export function remembered(): { company: string; username: string } | null {
  try {
    return JSON.parse(localStorage.getItem(REMEMBER_KEY) || "null");
  } catch {
    return null;
  }
}

/** Đăng nhập ngay trên trang /login (POST /api/public/company-login/). */
export async function passwordLogin(company: string, username: string, password: string, remember = false): Promise<void> {
  const res = await fetch(`${API_URL}/api/public/company-login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ company, username, password }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<TokenResponse> & { detail?: string };
  if (res.status === 429) throw new Error(data.detail || "Thử sai quá nhiều lần, vui lòng đợi một lát rồi thử lại.");
  if (!res.ok || !data.access_token) throw new Error(data.detail || "Không đăng nhập được, vui lòng thử lại.");
  companyKey.clear();
  saveTokens(data as TokenResponse, remember);
  if (remember) {
    localStorage.setItem(REMEMBER_KEY, JSON.stringify({ company, username }));
    // Nhờ trình duyệt lưu mật khẩu vào trình quản lý mật khẩu của nó (Chrome/Edge); trình duyệt khác tự hỏi sau khi gửi form.
    const PC = (window as unknown as { PasswordCredential?: new (d: { id: string; password: string; name?: string }) => Credential })
      .PasswordCredential;
    if (PC && navigator.credentials?.store)
      await navigator.credentials.store(new PC({ id: username, password, name: `${username} · ${company}` })).catch(() => undefined);
  } else {
    localStorage.removeItem(REMEMBER_KEY);
  }
}
