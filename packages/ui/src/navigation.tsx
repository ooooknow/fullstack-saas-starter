"use client";

import {
  Check,
  ChevronDown,
  Languages,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { EmptyState } from "./feedback.js";
import { Badge, cn, Skeleton } from "./primitives.js";

export interface TabOption<T extends string = string> {
  value: T;
  label: string;
  badge?: ReactNode;
}

export interface TabsProps<T extends string = string> {
  items: readonly TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  className,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1",
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              active ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900",
            )}
          >
            <span>{item.label}</span>
            {item.badge}
          </button>
        );
      })}
    </div>
  );
}

export interface DataTableColumn<T> {
  key: string;
  header: string;
  className?: string;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  emptyTitle = "No data",
  emptyDescription,
  className,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div className={cn("space-y-2 rounded-xl border border-slate-200 bg-white p-4", className)}>
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} className={className} />;
  }

  return (
    <div className={cn("overflow-x-auto rounded-xl border border-slate-200 bg-white", className)}>
      <table className="w-full min-w-[540px] border-collapse text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className={cn("px-4 py-3", col.className)}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={rowKey(row)} className="transition-colors hover:bg-slate-50/60">
              {columns.map((col) => (
                <td key={col.key} className={cn("px-4 py-3 text-slate-700", col.className)}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface AppShellNavItem {
  key: string;
  label: string;
  icon: ReactNode;
  badge?: ReactNode;
  active?: boolean;
  onClick: () => void;
}

export interface SidebarSectionItem {
  key: string;
  label: string;
  icon?: ReactNode;
  meta?: ReactNode;
  active?: boolean;
  onClick: () => void;
}

export interface SidebarSection {
  key: string;
  title: string;
  action?: ReactNode;
  emptyText?: string;
  items: readonly SidebarSectionItem[];
}

export interface AppSidebarLabels {
  collapseSidebar?: string;
  expandSidebar?: string;
  openMenu?: string;
  closeMenu?: string;
  closeBackdrop?: string;
  primaryNav?: string;
}

export interface AppSidebarLayoutProps {
  brand: ReactNode;
  brandCompact?: ReactNode;
  navItems: readonly AppShellNavItem[];
  sections?: readonly SidebarSection[];
  headerLeft?: ReactNode;
  headerRight?: ReactNode;
  sidebarFooter?: ReactNode;
  labels?: AppSidebarLabels;
  storageKey?: string;
  defaultCollapsed?: boolean;
  children: ReactNode;
}

/**
 * 现代商业 SaaS 可折叠侧边栏布局：
 * - PC (`lg+`) 支持一键折叠展开（68px ↔ 256px），自动持久化到 localStorage；
 * - 支持多分组目录（如空间列表、最近记录）与底部配额/用户卡；
 * - H5 (`<lg`) 使用顶部栏 + 抽屉式侧栏，支持 Esc 与遮罩关闭，严格防横向溢出。
 */
export function AppSidebarLayout({
  brand,
  brandCompact,
  navItems,
  sections = [],
  headerLeft,
  headerRight,
  sidebarFooter,
  labels,
  storageKey,
  defaultCollapsed = false,
  children,
}: AppSidebarLayoutProps) {
  const uiLabels = {
    collapseSidebar: labels?.collapseSidebar ?? "Collapse sidebar",
    expandSidebar: labels?.expandSidebar ?? "Expand sidebar",
    openMenu: labels?.openMenu ?? "Open navigation menu",
    closeMenu: labels?.closeMenu ?? "Close navigation",
    closeBackdrop: labels?.closeBackdrop ?? "Close sidebar backdrop",
    primaryNav: labels?.primaryNav ?? "Primary navigation",
  };
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!storageKey || typeof window === "undefined") return;
    const saved = window.localStorage.getItem(storageKey);
    if (saved === "1") setCollapsed(true);
    if (saved === "0") setCollapsed(false);
  }, [storageKey]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      if (storageKey && typeof window !== "undefined") {
        window.localStorage.setItem(storageKey, next ? "1" : "0");
      }
      return next;
    });
  }

  function renderNavContent(isCompact: boolean, closeMobile?: () => void) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <nav aria-label={uiLabels.primaryNav} className="space-y-1 p-2.5">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              title={isCompact ? item.label : undefined}
              onClick={() => {
                item.onClick();
                closeMobile?.();
              }}
              className={cn(
                "flex w-full cursor-pointer items-center gap-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900",
                isCompact ? "justify-center px-2 py-2.5" : "px-3 py-2",
                item.active
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <span className="shrink-0">{item.icon}</span>
              {!isCompact ? (
                <>
                  <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
                  {item.badge ? <span className="shrink-0">{item.badge}</span> : null}
                </>
              ) : null}
            </button>
          ))}
        </nav>

        {!isCompact && sections.length > 0 ? (
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-2.5 py-2">
            {sections.map((section) => (
              <div key={section.key} className="space-y-1.5">
                <div className="flex items-center justify-between px-2">
                  <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    {section.title}
                  </span>
                  {section.action}
                </div>
                {section.items.length === 0 ? (
                  section.emptyText ? (
                    <p className="px-2 py-1 text-xs text-slate-400">{section.emptyText}</p>
                  ) : null
                ) : (
                  <div className="space-y-0.5">
                    {section.items.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          item.onClick();
                          closeMobile?.();
                        }}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900",
                          item.active
                            ? "bg-slate-100 text-slate-900"
                            : "text-slate-600 hover:bg-slate-100/70 hover:text-slate-900",
                        )}
                      >
                        {item.icon ? (
                          <span className="shrink-0 text-slate-400">{item.icon}</span>
                        ) : null}
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {item.meta ? (
                          <span className="shrink-0 tabular-nums text-slate-400">{item.meta}</span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {sidebarFooter && !isCompact ? (
          <div className="border-t border-slate-100 p-3">{sidebarFooter}</div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-slate-50 text-slate-900">
      {/* PC 可折叠侧边栏 */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 ease-out lg:flex",
          collapsed ? "w-[68px]" : "w-64",
        )}
      >
        <div
          className={cn(
            "flex h-14 shrink-0 items-center border-b border-slate-100 px-3",
            collapsed ? "justify-center" : "justify-between",
          )}
        >
          {collapsed ? (brandCompact ?? brand) : <div className="min-w-0 truncate">{brand}</div>}
          {!collapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={uiLabels.collapseSidebar}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {collapsed ? (
          <div className="flex justify-center border-b border-slate-100 py-2">
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={uiLabels.expandSidebar}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {renderNavContent(collapsed)}
      </aside>

      {/* H5 抽屉式侧边栏 */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label={uiLabels.closeBackdrop}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-slate-950/45"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-100 px-4">
              <div className="min-w-0 truncate">{brand}</div>
              <button
                type="button"
                aria-label={uiLabels.closeMenu}
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavContent(false, () => setMobileOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* 主区域 */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              aria-label={uiLabels.openMenu}
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 truncate lg:hidden">{brand}</div>
            {headerLeft ? <div className="hidden min-w-0 lg:block">{headerLeft}</div> : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">{headerRight}</div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-5 lg:px-8 lg:py-6">{children}</main>
      </div>
    </div>
  );
}

export interface UserMenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  onClick: () => void;
}

export interface UserMenuProps {
  name: string;
  subtitle?: string;
  badge?: string;
  items: readonly UserMenuItem[];
  placement?: "top" | "bottom";
  className?: string;
}

export function UserMenu({
  name,
  subtitle,
  badge,
  items,
  placement = "top",
  className,
}: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const initial = (name.trim()[0] ?? "U").toUpperCase();

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200/80 bg-white px-2.5 py-2 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
          {initial}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-xs font-semibold text-slate-900">{name}</span>
            {badge ? (
              <Badge
                variant={badge === "PRO" ? "success" : "default"}
                className="px-1.5 py-0 text-[10px]"
              >
                {badge}
              </Badge>
            ) : null}
          </span>
          {subtitle ? (
            <span className="block truncate text-[11px] text-slate-500">{subtitle}</span>
          ) : null}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150",
            open ? "rotate-180" : "",
          )}
        />
      </button>

      {open ? (
        <div
          role="menu"
          className={cn(
            "absolute z-40 w-full min-w-[200px] rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg",
            placement === "top" ? "right-0 bottom-full mb-2" : "top-full right-0 mt-2",
          )}
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
              className={cn(
                "flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors",
                item.danger
                  ? "text-rose-600 hover:bg-rose-50"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              {item.icon ? <span className="shrink-0">{item.icon}</span> : null}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export interface LocaleSwitcherProps<T extends string = string> {
  locale: T;
  options: readonly { value: T; label: string }[];
  onChange: (next: T) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * 轻量多语言下拉切换器（支持 2 / 3 / N 语种，Web / Admin 共享，无业务文案耦合）。
 */
export function LocaleSwitcher<T extends string = string>({
  locale,
  options,
  onChange,
  ariaLabel = "Switch language",
  className,
}: LocaleSwitcherProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const currentOption = options.find((o) => o.value === locale) ?? options[0];
  if (!currentOption) return null;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
      >
        <Languages className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        <span>{currentOption.label}</span>
        <ChevronDown
          className={cn(
            "h-3 w-3 shrink-0 text-slate-400 transition-transform duration-150",
            open ? "rotate-180" : "",
          )}
        />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute top-full right-0 z-40 mt-1.5 min-w-[132px] rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
        >
          {options.map((opt) => {
            const active = opt.value === locale;
            return (
              <button
                key={opt.value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setOpen(false);
                  onChange(opt.value);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                  active
                    ? "bg-slate-100 text-slate-900"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                )}
              >
                <span>{opt.label}</span>
                {active ? <Check className="h-3.5 w-3.5 shrink-0 text-slate-900" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export interface AppShellProps {
  brand: ReactNode;
  navItems: readonly AppShellNavItem[];
  headerRight?: ReactNode;
  sidebarFooter?: ReactNode;
  children: ReactNode;
}

/**
 * 兼容旧入口的简化 SaaS 外壳，底层统一委托给 AppSidebarLayout。
 */
export function AppShell(props: AppShellProps) {
  return <AppSidebarLayout {...props} />;
}
