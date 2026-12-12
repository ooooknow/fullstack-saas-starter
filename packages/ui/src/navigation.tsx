"use client";

import type { ReactNode } from "react";
import { EmptyState } from "./feedback.js";
import { cn, Skeleton } from "./primitives.js";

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
  emptyTitle = "暂无数据",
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
  active?: boolean;
  onClick: () => void;
}

export interface AppShellProps {
  brand: ReactNode;
  navItems: readonly AppShellNavItem[];
  headerRight?: ReactNode;
  sidebarFooter?: ReactNode;
  children: ReactNode;
}

/**
 * PC 左侧固定栏 + H5 底部导航栏的通用 SaaS 外壳（严格防横向溢出）。
 */
export function AppShell({ brand, navItems, headerRight, sidebarFooter, children }: AppShellProps) {
  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-slate-50 text-slate-900">
      {/* PC 侧边栏 */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-14 items-center border-b border-slate-100 px-4">{brand}</div>
        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className={cn(
                "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                item.active
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>
        {sidebarFooter ? (
          <div className="border-t border-slate-100 p-3">{sidebarFooter}</div>
        ) : null}
      </aside>

      {/* 主区域 */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs lg:px-6">
          <div className="flex items-center gap-2 lg:hidden">{brand}</div>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-2">{headerRight}</div>
        </header>

        <main className="min-w-0 flex-1 px-4 pt-5 pb-20 lg:px-6 lg:pb-8">{children}</main>
      </div>

      {/* H5 底部导航 */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-slate-200 bg-white/95 backdrop-blur-xs lg:hidden"
      >
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={item.onClick}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium",
              item.active ? "text-slate-900" : "text-slate-500",
            )}
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
