import { useSyncExternalStore } from "react";

/** Kiểu giao diện đang áp: classic (thường) | glass (Liquid Glass, gói Cao cấp / Siêu cấp). Đọc từ html[data-style]. */
export type UiStyle = "classic" | "glass";

const listeners = new Set<() => void>();

export function currentUiStyle(): UiStyle {
  return document.documentElement.dataset.style === "glass" ? "glass" : "classic";
}

/** applyTheme gọi sau khi đổi html[data-style] để component vẽ lại. */
export function notifyUiStyle() {
  for (const l of listeners) l();
}

export function useUiStyle(): UiStyle {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    currentUiStyle,
  );
}
