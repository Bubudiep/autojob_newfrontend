import {
  forwardRef,
  lazy,
  Suspense,
  type ComponentType,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { LuInbox, LuLoaderCircle, LuX } from "react-icons/lu";

import { cn } from "@/lib/cn";
import { useUiStyle } from "@/theme/uiStyle";

// Kính WebGL của bộ Liquid Glass: chỉ tải khi công ty dùng giao diện glass (gói Cao cấp / Siêu cấp).
const GlassButton = lazy(() => import("@/components/liquid-glass/glass-button"));
const GlassTabs = lazy(() => import("@/components/liquid-glass/glass-tabs"));
const GlassCard = lazy(() => import("@/components/liquid-glass/glass-card"));
const GlassCounter = lazy(() => import("@/components/liquid-glass/glass-counter"));

/*
 * Thành phần dùng chung — cùng kiểu với trang quản trị admin/ (Jira / Figma, xem index.css):
 * control cao 28px, bo theo biến --radius-*, viền #D0D4DB, màu chính brand-600 = màu của công ty.
 * API giữ như frontend/ cũ để các trang chép sang không phải sửa.
 */

// --- Button --------------------------------------------------------------------
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "success";
  size?: "sm" | "md";
  loading?: boolean;
  icon?: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, icon, className, children, disabled, ...rest },
  ref,
) {
  const glass = useUiStyle() === "glass";
  const plain = (
    <button
      ref={ref}
      data-ui="Button"
      data-variant={variant}
      disabled={disabled || loading}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:shrink-0 mobile:rounded-full",
        size === "sm" ? "h-6 px-2 text-xs mobile:h-7 mobile:px-2.5" : "h-7 px-3 text-sm mobile:h-9 mobile:px-4 mobile:[&_svg]:size-4",
        !children && (size === "sm" ? "w-6 px-0 mobile:w-7 mobile:px-0" : "w-7 px-0 mobile:w-9 mobile:px-0"),
        variant === "primary" && "bg-brand-600 text-white hover:bg-brand-700 mobile:shadow-[0_4px_12px_-4px_color-mix(in_oklab,var(--color-brand-600)_60%,transparent)]",
        variant === "secondary" && "border border-[#d0d4db] bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 mobile:border-[rgb(9_30_66/0.12)]",
        variant === "ghost" && "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
        variant === "danger" && "bg-[#c9372c] text-white hover:bg-[#ae2e24]",
        variant === "success" && "bg-[#22a06b] text-white hover:bg-[#1f845a]",
        className,
      )}
      {...rest}
    >
      {loading ? <LuLoaderCircle className="animate-spin" /> : icon}
      {children}
    </button>
  );
  if (!glass || variant === "ghost") return plain;
  // Liquid Glass: nút kính WebGL "tinted" — lấy màu từ chính background của nút (như cách dùng của bộ kit).
  // Máy tính: hàng 32 px (size sm); điện thoại: 40 px (md), nút nhỏ vẫn 32 px.
  const mobile = document.documentElement.dataset.uiDevice === "mobile";
  return (
    <Suspense fallback={plain}>
      <GlassButton
        ref={ref}
        material="tinted"
        size={mobile && size === "md" ? "md" : "sm"}
        icon={loading ? <LuLoaderCircle className="animate-spin" /> : icon}
        iconPosition="start"
        disabled={disabled || loading}
        data-ui="Button"
        data-variant={variant}
        className={cn(GLASS_TINT[variant], !children && (mobile && size === "md" ? "w-10 !px-0" : "w-8 !px-0"), className)}
        {...(rest as object)}
      >
        {children}
      </GlassButton>
    </Suspense>
  );
});

const GLASS_TINT = {
  primary: "bg-brand-600 text-white",
  secondary: "border border-black/10 bg-white text-neutral-900",
  danger: "bg-[#c9372c] text-white",
  success: "bg-[#22a06b] text-white",
  ghost: "",
} as const;


// --- Form controls ---------------------------------------------------------------
const control =
  "w-full rounded-md border border-[#d0d4db] bg-white px-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-400 focus:border-brand-600 focus:shadow-[0_0_0_1px_var(--color-brand-600)] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 mobile:rounded-lg mobile:border-transparent mobile:shadow-[var(--m-shadow)] mobile:hover:border-transparent mobile:focus:border-brand-600 mobile:focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-brand-600)_18%,transparent)]";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} data-ui="Control" className={cn(control, "h-7 mobile:h-9", className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return <textarea ref={ref} data-ui="Control" className={cn(control, "min-h-20 py-1.5 mobile:py-2", className)} {...rest} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...rest },
  ref,
) {
  return (
    <select ref={ref} data-ui="Control" className={cn(control, "h-7 pr-7 mobile:h-9", className)} {...rest}>
      {children}
    </select>
  );
});

export function Field({
  label,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 block text-xs font-medium text-slate-700">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-2xs text-[#c9372c]">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-2xs text-slate-500">{hint}</span>
      ) : null}
    </label>
  );
}

// --- Display -----------------------------------------------------------------------
/** Khối nội dung (SectionCard): viền slate-200, nền trắng, không bóng. */
/**
 * `glass`: ở giao diện Liquid Glass, thẻ làm bằng kính (GlassCard của bộ kit) thay cho nền trắng.
 * Chỉ dùng cho vài thẻ trên trang Tổng quan; các trang danh sách vẫn để thẻ trắng phẳng như bộ kit khuyên.
 */
export function Card({ className, children, glass }: { className?: string; children: ReactNode; glass?: boolean }) {
  const glassUi = useUiStyle() === "glass";
  const plain = (
    <div data-ui="SectionCard" className={cn("rounded-lg border border-slate-200 bg-white mobile:rounded-xl", className)}>
      {children}
    </div>
  );
  if (!glass || !glassUi) return plain;
  return (
    <Suspense fallback={plain}>
      <GlassCard data-ui="GlassSectionCard" tint={GLASS_CARD_TINT} optics={GLASS_CARD_OPTICS} className={cn("rounded-2xl", className)}>
        {children}
      </GlassCard>
    </Suspense>
  );
}

/** Độ phủ trắng của thẻ kính: thấp hơn mặc định 0.85 của bộ kit để nền màu chuyển phía sau còn nhìn thấy. */
const GLASS_CARD_TINT = 0.6;
/**
 * Thẻ của bộ kit mặc định tắt hết ánh sáng (light 0) nên trên nền chuyển màu mịn trông như thẻ mờ thường.
 * Ở đây bật lại ánh sáng trên kính (ánh phản chiếu phía trên, viền sáng, quầng fresnel) và một đường trắng
 * sát mép cho cảm giác tráng gương; viền sáng nghiêng theo con trỏ.
 */
const GLASS_CARD_OPTICS = {
  light: 1,
  reflection: 1.4,
  fresnel: 1.2,
  rim: 1.3,
  mirror: 1,
  cursorLight: true,
  borderColor: "#ffffff",
  borderAlpha: 0.75,
  refraction: 1.6,
  dispersion: 0.1,
};

/** Tag dạng "lozenge" của Jira: không viền, chữ 600. */
const badgeTones = {
  slate: "bg-slate-100 text-slate-600",
  indigo: "bg-brand-50 text-brand-700",
  green: "bg-[#dcfff1] text-[#216e4e]",
  amber: "bg-[#fff7d6] text-[#a54800]",
  red: "bg-[#ffeceb] text-[#ae2e24]",
  blue: "bg-[#e9f2ff] text-[#0055cc]",
} as const;
export type Tone = keyof typeof badgeTones;

export function Badge({ tone = "slate", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded px-1.5 py-px text-2xs font-semibold", badgeTones[tone])}>
      {children}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <LuLoaderCircle className={cn("size-5 animate-spin text-brand-600", className)} />;
}

export function EmptyState({
  title,
  description,
  action,
  icon: Icon = LuInbox,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 py-12 text-center">
      <Icon className="size-6 text-slate-300" />
      <p className="text-xs font-medium text-slate-500">{title}</p>
      {description && <p className="max-w-sm text-xs text-slate-400">{description}</p>}
      {action}
    </div>
  );
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <div className="rounded-md border border-[#fd9891] bg-[#ffeceb] px-3 py-2 text-sm text-[#ae2e24]">
      {error instanceof Error ? error.message : String(error)}
    </div>
  );
}

/** StatCard: nhãn chữ hoa nhỏ, số to (tabular-nums), chú thích. */
// Số trên thẻ thống kê ở giao diện Liquid Glass: các chữ số quay từ 0 lên giá trị thật khi thẻ hiện ra, và quay tiếp mỗi khi số đổi.
function RollingNumber({ value }: { value: number }) {
  const [ready, setReady] = useState(false);
  // Bộ đếm hiện số 0 trước; chỉ khi nó đã thật sự lên màn hình (OnMount bên dưới chạy) mới đưa số thật, để lần đầu cũng thấy số quay.
  const shown = ready ? value : 0;
  return (
    <Suspense fallback={value.toLocaleString("vi-VN")}>
      <GlassCounter value={shown} follow locales="vi-VN" />
      <OnMount run={() => setReady(true)} />
    </Suspense>
  );
}

function OnMount({ run }: { run: () => void }) {
  useEffect(() => {
    const id = requestAnimationFrame(run);
    return () => cancelAnimationFrame(id);
  }, [run]);
  return null;
}

export function Stat({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: string; icon?: ReactNode }) {
  const glass = useUiStyle() === "glass";
  if (glass && typeof value === "number") value = <RollingNumber value={value} />;
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 truncate text-3xs font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</div>
        {icon && <span className="text-slate-400 [&_svg]:size-3.5 mobile:[&_svg]:size-4">{icon}</span>}
      </div>
      <div className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-slate-900">{value}</div>
      {hint && <div className="mt-0.5 truncate text-2xs text-slate-400">{hint}</div>}
    </>
  );
  const plain = (
    <div data-ui="StatCard" className="min-w-0 rounded-lg border border-slate-200 bg-white px-3.5 py-3 transition hover:border-slate-300 mobile:rounded-xl mobile:px-4">
      {body}
    </div>
  );
  if (!glass) return plain;
  return (
    <Suspense fallback={plain}>
      <GlassCard data-ui="GlassStatCard" tint={GLASS_CARD_TINT} optics={GLASS_CARD_OPTICS} className="min-w-0 rounded-2xl px-3.5 py-3 mobile:px-4">
        {body}
      </GlassCard>
    </Suspense>
  );
}

// --- Modal --------------------------------------------------------------------------
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg" | "xl" | "2xl";
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div data-ui="ModalBackdrop" className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-start sm:p-3 sm:pt-6" onMouseDown={onClose}>
      <div
        data-ui="Modal"
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
        className={cn(
          "flex max-h-[92dvh] w-full flex-col rounded-t-xl bg-white shadow-overlay sm:max-h-[calc(100dvh-48px)] sm:rounded-xl mobile:rounded-t-3xl mobile:shadow-[0_-8px_40px_-8px_rgb(9_30_66/0.3)] sm:mobile:rounded-3xl",
          size === "md" && "max-w-lg",
          size === "lg" && "max-w-2xl",
          size === "xl" && "max-w-4xl",
          size === "2xl" && "max-w-6xl",
        )}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-2.5">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 mobile:-mr-2 mobile:rounded-full mobile:p-2" aria-label="Đóng">
            <LuX className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">{children}</div>
        {footer && (
          <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] sm:pb-2.5 max-sm:mobile:[&>button]:flex-1">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Đầu trang: tiêu đề 14/600 + mô tả bên trái, nút hành động bên phải. */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div data-ui="PageHeader" className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2 text-lg font-semibold leading-tight tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Tabs<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: string; count?: number }[];
}) {
  const glass = useUiStyle() === "glass";
  const count = (n?: number) =>
    n !== undefined && <span className="rounded bg-slate-100 px-1 text-2xs font-semibold leading-[14px] tabular-nums text-slate-600">{n}</span>;
  const plain = (
    <div data-ui="SectionTabs" className="[scrollbar-width:none] [&::-webkit-scrollbar]:hidden mb-3 flex gap-5 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-slate-200)]">
      {items.map((it) => (
        <button
          key={it.value}
          onClick={() => onChange(it.value)}
          className={cn(
            "flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 py-2 text-sm font-medium transition-colors",
            value === it.value ? "border-brand-600 text-brand-700" : "border-transparent text-slate-600 hover:text-slate-900",
          )}
        >
          {it.label}
          {count(it.count)}
        </button>
      ))}
    </div>
  );
  if (!glass) return plain;
  // Liquid Glass: mục đang chọn là thấu kính kính trượt theo khi đổi tab
  return (
    <Suspense fallback={plain}>
      <div data-ui="SectionTabs" className="[scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 mb-3 overflow-x-auto px-1 py-1">
        <GlassTabs
          aria-label="Mục"
          value={value as string}
          onValueChange={(v: string) => onChange(v as T)}
          options={items.map((it) => ({
            value: it.value as string,
            label: (
              <span className="inline-flex items-center gap-1.5">
                {it.label}
                {count(it.count)}
              </span>
            ),
          }))}
        />
      </div>
    </Suspense>
  );
}
