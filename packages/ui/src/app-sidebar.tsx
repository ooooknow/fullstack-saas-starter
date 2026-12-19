"use client";

import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "./primitives.js";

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
  collapseSidebar: string;
  expandSidebar: string;
  openMenu: string;
  closeMenu: string;
  closeBackdrop: string;
  primaryNav: string;
}

export interface AppSidebarLayoutProps {
  brand: ReactNode;
  brandCompact?: ReactNode;
  navItems: readonly AppShellNavItem[];
  sections?: readonly SidebarSection[];
  headerLeft?: ReactNode;
  headerRight?: ReactNode;
  sidebarFooter?: ReactNode;
  labels: AppSidebarLabels;
  storageKey?: string;
  defaultCollapsed?: boolean;
  children: ReactNode;
}

/**
 * Collapsible SaaS Sidebar Layout (fully powered by semantic Design Tokens).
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
  const uiLabels = labels;

  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileDrawerRef = useRef<HTMLElement | null>(null);
  const mobileCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobilePreviousFocusRef = useRef<Element | null>(null);

  useEffect(() => {
    if (!storageKey || typeof window === "undefined") return;
    const saved = window.localStorage.getItem(storageKey);
    if (saved === "1") setCollapsed(true);
    if (saved === "0") setCollapsed(false);
  }, [storageKey]);

  useEffect(() => {
    if (!mobileOpen) return;
    mobilePreviousFocusRef.current = document.activeElement;
    mobileCloseButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const root = mobileDrawerRef.current;
      if (!root) return;
      const focusable = Array.from(
        root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      const previous = mobilePreviousFocusRef.current;
      if (previous instanceof HTMLElement && document.contains(previous)) {
        previous.focus();
      }
    };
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
                "flex w-full cursor-pointer items-center gap-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                isCompact ? "justify-center px-2 py-2.5" : "px-3 py-2",
                item.active
                  ? "bg-brand text-brand-foreground shadow-xs"
                  : "text-ink-muted hover:bg-surface-muted hover:text-ink",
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
                  <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
                    {section.title}
                  </span>
                  {section.action}
                </div>
                {section.items.length === 0 ? (
                  section.emptyText ? (
                    <p className="px-2 py-1 text-xs text-ink-subtle">{section.emptyText}</p>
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
                          "flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand",
                          item.active
                            ? "bg-surface-muted text-ink"
                            : "text-ink-muted hover:bg-surface-muted/70 hover:text-ink",
                        )}
                      >
                        {item.icon ? (
                          <span className="shrink-0 text-ink-subtle">{item.icon}</span>
                        ) : null}
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {item.meta ? (
                          <span className="shrink-0 tabular-nums text-ink-subtle">{item.meta}</span>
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
          <div className="border-t border-line p-3">{sidebarFooter}</div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-canvas text-ink">
      {/* PC collapsible sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 ease-out lg:flex",
          collapsed ? "w-[68px]" : "w-64",
        )}
      >
        <div
          className={cn(
            "flex h-14 shrink-0 items-center border-b border-line px-3",
            collapsed ? "justify-center" : "justify-between",
          )}
        >
          {collapsed ? (brandCompact ?? brand) : <div className="min-w-0 truncate">{brand}</div>}
          {!collapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={uiLabels.collapseSidebar}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {collapsed ? (
          <div className="flex justify-center border-b border-line py-2">
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={uiLabels.expandSidebar}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label={uiLabels.closeBackdrop}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-backdrop"
          />
          <aside
            ref={mobileDrawerRef}
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-surface shadow-xl"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
              <div className="min-w-0 truncate">{brand}</div>
              <button
                ref={mobileCloseButtonRef}
                type="button"
                aria-label={uiLabels.closeMenu}
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-ink-subtle hover:bg-surface-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavContent(false, () => setMobileOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur-xs lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              aria-label={uiLabels.openMenu}
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink lg:hidden"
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
