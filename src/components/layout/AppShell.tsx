import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  LuBuilding2,
  LuChevronDown,
  LuChevronRight,
  LuCornerDownLeft,
  LuHouse,
  LuLayoutGrid,
  LuLogOut,
  LuMenu,
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuRefreshCw,
  LuSearch,
  LuUser,
  LuX,
} from "react-icons/lu";
import { matchPath, Outlet, useLocation, useNavigate } from "react-router";

import { useWorkspace, type NavApp, type NavGroup } from "@/apps/WorkspaceProvider";
import { useAuth } from "@/auth/AuthProvider";
import { ErrorBox, Spinner } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useSocketStatus } from "@/socket";

/**
 * Khung trang app công ty — cùng bố cục với admin/ (AdminShell, kiểu Jira / Figma):
 *   TopBar 48px (logo công ty + thu gọn · Breadcrumbs ⟷ tìm nhanh Ctrl K · realtime, tải lại, tài khoản)
 *   Sidebar 240px / 56px khi thu gọn: các app công ty được dùng (từ /api/workspace/), nhóm theo cấu hình
 *   Điện thoại: ngăn kéo trái + thanh 4 nút dưới đáy.
 * Màu sidebar / nền / màu chính theo theme công ty (biến --sb-*, --brand, --page-bg trong index.css).
 * Mỗi phần có data-ui="<Tên>" để F12 → Elements tìm đúng chỗ.
 */

const ROLE_TEXT: Record<string, string> = {
  owner: "Chủ công ty",
  admin: "Quản trị viên",
  staff: "Nhân sự",
  worker: "Người lao động",
};
const COLLAPSE_KEY = "autojob-new:sidebar-collapsed";

function useActive(groups: NavGroup[]) {
  const { pathname } = useLocation();
  let best: { group: NavGroup; item: NavApp } | null = null;
  for (const g of groups)
    for (const i of g.items) {
      const hit = i.to === "/" ? pathname === "/" : matchPath({ path: i.to, end: false }, pathname);
      if (hit && (!best || i.to.length > best.item.to.length)) best = { group: g, item: i };
    }
  return { group: best?.group ?? null, item: best?.item ?? null, pathname };
}

export function AppShell() {
  const navigate = useNavigate();
  const { me } = useAuth();
  const { groups, apps, loading, error } = useWorkspace();
  const { group, item, pathname } = useActive(groups);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === "1");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
  }, [collapsed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const company = me?.company;
  const breadcrumb: ReactNode[] = [company?.short_name || company?.name || "Công ty"];
  if (group?.title && group.title !== item?.label) breadcrumb.push(group.title);
  if (item) breadcrumb.push(item.label);
  if (item && pathname !== item.to) breadcrumb.push("Chi tiết");

  const go = (to: string) => navigate(to);

  return (
    <div data-ui="AppShell" className="min-h-screen bg-white text-slate-900">
      <TopBar
        collapsed={collapsed}
        breadcrumb={breadcrumb}
        onToggleCollapsed={() => setCollapsed((c) => !c)}
        onOpenMenu={() => setMobileOpen(true)}
        onOpenSearch={() => setPaletteOpen(true)}
      />

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/40" onClick={() => setMobileOpen(false)} />
          <div data-ui="MobileSidebar" className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-sb-bg p-3 shadow-overlay">
            <div className="mb-3 flex items-center justify-between">
              <Logo className="text-sb-fg" />
              <IconButton label="Đóng menu" onClick={() => setMobileOpen(false)} tone="sidebar">
                <LuX size={16} />
              </IconButton>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <SidebarNav groups={groups} active={item?.to} mini={false} onSelect={go} />
            </div>
          </div>
        </div>
      )}

      <div className="flex">
        <aside
          data-ui="Sidebar"
          className={cn(
            "sticky top-12 hidden h-[calc(100vh-48px)] shrink-0 flex-col border-r border-sb-border bg-sb-bg transition-[width] duration-150 lg:flex",
            collapsed ? "w-14" : "w-50",
          )}
        >
          <div className={cn("min-h-0 flex-1 overflow-y-auto py-3", collapsed ? "px-2" : "px-3")}>
            {loading ? (
              <Spinner className="mx-auto mt-4 size-4" />
            ) : (
              <SidebarNav groups={groups} active={item?.to} mini={collapsed} onSelect={go} />
            )}
          </div>
        </aside>

        <main
          data-ui="PageContent"
          className="min-h-[calc(100vh-48px)] min-w-0 flex-1 bg-background px-3 pt-4 pb-24 sm:px-5 lg:px-8 lg:py-5"
        >
          <div className="mb-1.5 md:hidden">
            <Breadcrumbs items={breadcrumb} />
          </div>
          {error ? <ErrorBox error={error} /> : loading ? <Spinner className="m-8" /> : <Outlet />}
        </main>
      </div>

      <BottomNav apps={apps} active={item?.to} onMenu={() => setMobileOpen(true)} onSelect={go} />

      {paletteOpen && <CommandPalette groups={groups} onClose={() => setPaletteOpen(false)} onSelect={go} />}
    </div>
  );
}

function Logo({ className }: { className?: string }) {
  const { me } = useAuth();
  const company = me?.company;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [company?.logo_url]);
  return (
    <div data-ui="TopBarLogo" className={cn("flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap", className)}>
      <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md bg-brand-600 text-white">
        {company?.logo_url && !failed ? (
          <img src={company.logo_url} alt="" className="logo-fit bg-white p-0.5" onError={() => setFailed(true)} />
        ) : (
          <LuBuilding2 size={15} />
        )}
      </span>
      <span className="truncate text-sm font-semibold">{company?.short_name || company?.name || "AutoJob"}</span>
      {me?.admin_mode && (
        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-2xs font-semibold text-amber-800">Chế độ quản trị</span>
      )}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  className,
  tone = "default",
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  tone?: "default" | "sidebar";
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-md transition-colors",
        tone === "sidebar" ? "text-sb-icon hover:bg-sb-hover hover:text-sb-fg" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
        className,
      )}
    >
      {children}
    </button>
  );
}

function SocketDot() {
  const status = useSocketStatus();
  const map = {
    open: ["bg-[#22a06b]", "Realtime đang kết nối"],
    connecting: ["bg-[#e2b203] animate-pulse", "Đang kết nối realtime…"],
    closed: ["bg-[#c9372c]", "Mất kết nối realtime, đang thử lại"],
    forbidden: ["bg-[#c9372c]", "Không có quyền realtime"],
    idle: ["bg-slate-300", "Realtime chưa bật"],
  } as const;
  const [cls, title] = map[status];
  return <span data-ui="SocketDot" title={title} className={cn("mx-1 inline-block size-2 rounded-full", cls)} />;
}

/** TopBar — TopBarBrand (rộng bằng Sidebar, cùng màu Sidebar) · TopBarCenter · TopBarRight */
function TopBar({
  collapsed,
  breadcrumb,
  onToggleCollapsed,
  onOpenMenu,
  onOpenSearch,
}: {
  collapsed: boolean;
  breadcrumb: ReactNode[];
  onToggleCollapsed: () => void;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
}) {
  return (
    <header data-ui="TopBar" className="sticky top-0 z-40 flex h-12 items-center border-b border-slate-200 bg-white">
      <div
        data-ui="TopBarBrand"
        className={cn(
          "flex h-full shrink-0 items-center gap-2 px-2 sm:px-3 lg:border-r lg:border-sb-border lg:bg-sb-bg lg:transition-[width] lg:duration-150",
          collapsed ? "lg:w-14 lg:justify-center lg:px-0" : "lg:w-50",
        )}
      >
        <IconButton label="Mở menu" onClick={onOpenMenu} className="lg:hidden">
          <LuMenu size={16} />
        </IconButton>
        <div className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
          <Logo className="text-slate-900 lg:text-sb-fg" />
        </div>
        <IconButton
          label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
          onClick={onToggleCollapsed}
          tone="sidebar"
          className="hidden lg:inline-flex"
        >
          {collapsed ? <LuPanelLeftOpen size={16} /> : <LuPanelLeftClose size={16} />}
        </IconButton>
      </div>

      <div data-ui="TopBarCenter" className="flex min-w-0 flex-1 items-center gap-4 px-2 sm:px-5 lg:px-8">
        <div className="hidden min-w-0 flex-1 md:block">
          <Breadcrumbs items={breadcrumb} />
        </div>
        <div data-ui="QuickSearchButton" className="hidden w-64 shrink-0 md:block xl:w-80">
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex h-7 w-full items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-left text-xs text-slate-400 transition hover:border-slate-300 hover:bg-white"
          >
            <LuSearch size={14} />
            <span className="flex-1 truncate">Tìm ứng dụng, chuyển trang…</span>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 font-sans text-2xs font-semibold text-slate-500">Ctrl K</kbd>
          </button>
        </div>
      </div>

      <div data-ui="TopBarRight" className="ml-auto flex shrink-0 items-center gap-1 pr-2 sm:pr-3">
        <SocketDot />
        <IconButton label="Tìm nhanh" onClick={onOpenSearch} className="md:hidden">
          <LuSearch size={16} />
        </IconButton>
        <IconButton label="Tải lại trang" onClick={() => window.location.reload()}>
          <LuRefreshCw size={15} />
        </IconButton>
        <div className="mx-1 hidden h-5 w-px bg-slate-200 sm:block" />
        <UserBox />
      </div>
    </header>
  );
}

function Breadcrumbs({ items }: { items: ReactNode[] }) {
  return (
    <div data-ui="Breadcrumbs" className="flex min-w-0 items-center gap-1 text-xs text-slate-400">
      {items.map((b, i) => (
        <Fragment key={i}>
          {i > 0 && <LuChevronRight size={10} className="shrink-0 text-slate-300" />}
          <span className={cn("truncate", i === items.length - 1 && "font-medium text-slate-600")}>{b}</span>
        </Fragment>
      ))}
    </div>
  );
}

/** SidebarNav — các nhóm app (SidebarGroup = SidebarGroupLabel + SidebarItem) */
function SidebarNav({
  groups,
  active,
  mini,
  onSelect,
}: {
  groups: NavGroup[];
  active?: string;
  mini: boolean;
  onSelect: (to: string) => void;
}) {
  const navRef = useRef<HTMLElement>(null);
  return (
    <nav ref={navRef} data-ui="SidebarNav" className="relative space-y-3">
      <SidebarActiveIndicator navRef={navRef} watch={`${active}|${mini}|${groups.length}`} />
      {groups.map((g, gi) => (
        <div key={g.title || `g${gi}`} data-ui="SidebarGroup">
          {mini
            ? gi > 0 && <div className="mx-auto mb-3 h-px w-6 bg-sb-border" />
            : g.title && (
                <div data-ui="SidebarGroupLabel" className="mb-1 px-2 text-xs font-medium leading-4 text-sb-muted">
                  {g.title}
                </div>
              )}
          <div className="space-y-px">
            {g.items.map((it) => {
              const on = it.to === active;
              const Icon = it.icon;
              return (
                <button
                  key={it.key}
                  type="button"
                  data-ui="SidebarItem"
                  title={mini ? it.label : it.description || undefined}
                  onClick={() => onSelect(it.to)}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "group relative flex h-8 w-full items-center gap-2.5 rounded-md text-left text-sm transition-colors",
                    mini ? "justify-center" : "px-2",
                    on ? "font-semibold text-sb-active-fg" : "font-medium text-sb-fg hover:bg-sb-hover",
                  )}
                >
                  <Icon size={16} className={cn("relative shrink-0", on ? "text-sb-indicator" : "text-sb-icon group-hover:text-sb-fg")} />
                  {!mini && <span className="relative min-w-0 flex-1 truncate">{it.label}</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

/** Khối nền + vạch trái trượt tới mục đang chọn. */
function SidebarActiveIndicator({ navRef, watch }: { navRef: RefObject<HTMLElement | null>; watch: string }) {
  const [box, setBox] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const [animate, setAnimate] = useState(false);
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => {
      const el = nav.querySelector<HTMLElement>('[data-ui="SidebarItem"][aria-current="page"]');
      if (!el) {
        setBox(null);
        return;
      }
      const n = nav.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      setBox({ top: r.top - n.top, left: r.left - n.left, width: r.width, height: r.height });
    };
    measure();
    const t = requestAnimationFrame(() => setAnimate(true));
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    return () => {
      cancelAnimationFrame(t);
      ro.disconnect();
    };
  }, [navRef, watch]);
  if (!box) return null;
  return (
    <span
      aria-hidden
      data-ui="SidebarActiveIndicator"
      className={cn(
        "pointer-events-none absolute left-0 top-0 rounded-md bg-sb-active",
        animate && "transition-[transform,width,height] duration-200 ease-out",
      )}
      style={{ transform: `translate(${box.left}px, ${box.top}px)`, width: box.width, height: box.height }}
    >
      <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-sb-indicator" />
    </span>
  );
}

/** UserBox — góc phải TopBar: avatar + tên / vai trò; bấm mở menu (Hồ sơ của tôi · Đăng xuất). */
function UserBox() {
  const { me, role, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const name = me?.full_name || me?.username || "";
  const initial = name.trim().charAt(0).toLocaleUpperCase("vi-VN") || "U";
  const roleText = (role && ROLE_TEXT[role]) || "";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm transition-colors";
  return (
    <div ref={ref} data-ui="UserBox" className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-8 items-center gap-2 rounded-md pl-1 pr-1 transition-colors hover:bg-slate-100 sm:pr-2"
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-2xs font-semibold text-white">
          {initial}
        </span>
        <span className="hidden max-w-40 min-w-0 text-left leading-tight sm:block">
          <span className="block truncate text-sm font-semibold text-slate-900">{name}</span>
          <span className="block truncate text-2xs text-slate-500">{roleText}</span>
        </span>
        <LuChevronDown size={14} className="hidden text-slate-400 sm:block" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-1 w-56 rounded-lg border border-slate-200 bg-white p-1.5 shadow-overlay">
          <div className="border-b border-slate-100 px-2 pt-1 pb-2">
            <div className="truncate text-sm font-semibold text-slate-900">{name}</div>
            <div className="truncate text-xs text-slate-500">
              {roleText}
              {me?.company ? ` · ${me.company.short_name || me.company.name}` : ""}
            </div>
          </div>
          <div className="pt-1">
            <button
              type="button"
              role="menuitem"
              className={cn(item, "text-slate-700 hover:bg-slate-100")}
              onClick={() => {
                setOpen(false);
                navigate("/ho-so");
              }}
            >
              <LuUser size={15} className="text-slate-500" /> Hồ sơ của tôi
            </button>
            <button
              type="button"
              role="menuitem"
              className={cn(item, "text-[#ae2e24] hover:bg-[#ffeceb]")}
              onClick={() => void logout()}
            >
              <LuLogOut size={15} /> Đăng xuất
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** BottomNav — điện thoại: Trang chủ · app chính đầu tiên · Menu · Hồ sơ */
function BottomNav({
  apps,
  active,
  onMenu,
  onSelect,
}: {
  apps: NavApp[];
  active?: string;
  onMenu: () => void;
  onSelect: (to: string) => void;
}) {
  const main = apps.find((a) => a.to !== "/" && a.to !== "/ho-so");
  const items: { label: string; icon: NavApp["icon"]; to?: string }[] = [
    { label: "Trang chủ", icon: LuHouse, to: "/" },
    ...(main ? [{ label: main.label, icon: main.icon, to: main.to }] : []),
    { label: "Menu", icon: LuLayoutGrid },
    { label: "Hồ sơ", icon: LuUser, to: "/ho-so" },
  ];
  return (
    <nav
      data-ui="BottomNav"
      aria-label="Điều hướng chính"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto flex max-w-lg">
        {items.map((it) => {
          const on = !!it.to && it.to === active;
          const Icon = it.icon;
          return (
            <li key={it.label} className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => (it.to ? onSelect(it.to) : onMenu())}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-14 w-full flex-col items-center justify-center gap-1 text-2xs font-medium transition-colors",
                  on ? "text-brand-600" : "text-slate-500 active:bg-slate-100",
                )}
              >
                <Icon size={20} />
                <span className="max-w-full truncate px-1">{it.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** CommandPalette — Ctrl K: gõ để lọc app, ↑ ↓ chọn, Enter mở, Esc đóng */
function CommandPalette({
  groups,
  onClose,
  onSelect,
}: {
  groups: NavGroup[];
  onClose: () => void;
  onSelect: (to: string) => void;
}) {
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const list = useMemo(() => {
    const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
    const k = norm(q.trim());
    return groups
      .flatMap((g) => g.items.map((i) => ({ ...i, groupTitle: g.title })))
      .filter((i) => !k || norm(`${i.label} ${i.groupTitle} ${i.description}`).includes(k));
  }, [q, groups]);

  const pick = (to: string) => {
    onSelect(to);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/40 px-3 pt-[12vh]" onMouseDown={onClose}>
      <div className="w-full max-w-[520px] overflow-hidden rounded-xl bg-white shadow-overlay" onMouseDown={(e) => e.stopPropagation()}>
        <div data-ui="CommandPalette" className="flex items-center gap-2 border-b border-slate-200 px-3">
          <LuSearch size={15} className="text-slate-400" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIdx((i) => Math.min(list.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && list[idx]) pick(list[idx].to);
              else if (e.key === "Escape") onClose();
            }}
            placeholder="Tìm ứng dụng… (VD: tạm ứng, chấm công)"
            className="h-10 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
          />
          <kbd className="rounded border border-slate-200 px-1.5 text-2xs font-semibold text-slate-500">Esc</kbd>
        </div>
        <div className="max-h-[360px] overflow-y-auto p-1.5">
          {list.map((i, n) => {
            const Icon = i.icon;
            const on = n === idx;
            return (
              <button
                key={i.key}
                type="button"
                onMouseEnter={() => setIdx(n)}
                onClick={() => pick(i.to)}
                className={cn(
                  "flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-xs",
                  on ? "bg-brand-50 text-brand-700" : "text-slate-700",
                )}
              >
                <Icon size={16} className={on ? "text-brand-600" : "text-slate-500"} />
                <span className="flex-1 font-medium">{i.label}</span>
                <span className="text-2xs text-slate-400">{i.groupTitle}</span>
                {on && <LuCornerDownLeft size={13} className="text-brand-600" />}
              </button>
            );
          })}
          {list.length === 0 && <div className="py-8 text-center text-sm text-slate-400">Không có ứng dụng phù hợp</div>}
        </div>
      </div>
    </div>
  );
}
