import type { MyCompany } from "@/api";

/** Lưu lại để index.html đặt ngay khi tải trang (trước khi gọi API) → không nháy favicon / tên mặc định. */
const BRANDING_KEY = "autojob.new.branding";
const DEFAULT = { title: "AutoJob", description: "Quản lý lao động, chấm công và tiền lương", icon: "/favicon.svg" };

export type CompanyBranding = Pick<MyCompany, "name" | "short_name" | "logo_url" | "avatar_url" | "slogan" | "about">;

let current = ""; // icon mới nhất được yêu cầu: ảnh tải xong trễ không ghi đè công ty khác

function setIcon(href: string) {
  document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((el) => {
    const isTouch = el.rel === "apple-touch-icon";
    // iOS không nhận SVG làm icon màn hình chính
    el.href = isTouch && href === DEFAULT.icon ? "/apple-touch-icon.png" : href;
    if (!isTouch) {
      if (href === DEFAULT.icon) el.type = "image/svg+xml";
      else el.removeAttribute("type");
    }
  });
}

/** Tên tab, mô tả và favicon theo công ty; null → về mặc định của AutoJob. Chưa có ảnh / ảnh lỗi → favicon mặc định. */
export function applyBranding(c: CompanyBranding | null | undefined) {
  const name = c?.short_name || c?.name;
  const title = name ? [name, c?.slogan].filter(Boolean).join(" · ") : DEFAULT.title;
  const description = (c?.slogan || c?.about || DEFAULT.description).replace(/\s+/g, " ").slice(0, 300);
  // Ảnh đại diện thường vuông nên hợp làm favicon hơn logo
  const icon = c?.avatar_url || c?.logo_url || DEFAULT.icon;
  document.title = title;
  document.querySelector('meta[name="description"]')?.setAttribute("content", description);

  const store = (usedIcon: string) => {
    try {
      if (name) localStorage.setItem(BRANDING_KEY, JSON.stringify({ title, description, icon: usedIcon }));
      else localStorage.removeItem(BRANDING_KEY);
    } catch {
      // bộ nhớ đầy / chế độ riêng tư → bỏ qua
    }
  };
  current = icon;
  if (icon === DEFAULT.icon) {
    setIcon(icon);
    return store(icon);
  }
  const done = (used: string) => {
    if (current !== icon) return;
    setIcon(used);
    store(used);
  };
  const img = new Image();
  img.onload = () => done(icon);
  img.onerror = () => done(DEFAULT.icon);
  img.src = icon;
}
