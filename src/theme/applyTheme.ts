import type { ThemeVars } from "@/api";

import { notifyUiStyle } from "./uiStyle";

/** Lưu lại để index.html áp ngay khi tải trang (trước khi gọi API) → không nháy màu mặc định. */
export const THEME_CACHE_KEY = "autojob.new.theme-vars";

export const DEFAULT_THEME: ThemeVars = {
  primary: "#0c66e4",
  sidebar: "light",
  radius: "default",
  font: "be-vietnam-pro",
  density: "compact",
  page_bg: "#f7f8f9",
  style: "classic",
};

/** Theme công ty (từ /api/workspace/) → biến CSS trên <html>. Xem bảng biến ở đầu index.css. */
export function applyTheme(theme: Partial<ThemeVars> | null | undefined) {
  const t = { ...DEFAULT_THEME, ...(theme ?? {}) };
  const vars: Record<string, string> = { "--brand": t.primary, "--page-bg": t.page_bg };
  const attrs: Record<string, string> = {
    "data-sidebar": t.sidebar,
    "data-radius": t.radius,
    "data-font": t.font,
    "data-density": t.density,
    "data-style": t.style,
  };
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  for (const [k, v] of Object.entries(attrs)) root.setAttribute(k, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.primary);
  notifyUiStyle();
  try {
    localStorage.setItem(THEME_CACHE_KEY, JSON.stringify({ vars, attrs }));
  } catch {
    // hết chỗ / chế độ riêng tư → bỏ qua, chỉ mất hiệu ứng áp sớm
  }
}
