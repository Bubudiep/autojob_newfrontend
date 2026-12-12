/**
 * Màn splash lúc mở app (khối #splash trong index.html, chỉ hiện trên điện thoại).
 * Gọi hideSplash() khi trang đầu tiên đã sẵn sàng; hiện tối thiểu MIN_MS để không nháy.
 */
const SPLASH_KEY = "autojob.new.splash";
const MIN_MS = 700;

declare global {
  interface Window {
    __splashStart?: number;
  }
}

let hidden = false;

export function hideSplash() {
  if (hidden) return;
  hidden = true;
  const el = document.getElementById("splash");
  if (!el) return;
  const wait = Math.max(0, MIN_MS - (Date.now() - (window.__splashStart ?? 0)));
  setTimeout(() => {
    el.classList.add("splash-out");
    setTimeout(() => el.remove(), 320);
  }, wait);
}

/** Lưu tên / logo công ty để lần mở sau splash hiện đúng công ty. */
export function rememberSplash(name?: string | null, logo?: string | null) {
  try {
    if (name) localStorage.setItem(SPLASH_KEY, JSON.stringify({ name, logo: logo || null }));
  } catch {
    // bộ nhớ đầy / chế độ riêng tư → bỏ qua
  }
}
