"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { EmptyState } from "./feedback.js";
import { cn, Skeleton } from "./primitives.js";

export type SortDirection = "asc" | "desc";

export interface DataTableSort {
  key: string;
  direction: SortDirection;
}

export interface DataTableSelection {
  selectedKeys: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
  selectAllLabel: string;
  selectRowLabel: (row: unknown) => string;
}

export interface DataTableColumn<T> {
  key: string;
  header: string;
  className?: string;
  headerClassName?: string;
  sortable?: boolean;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  emptyTitle: string;
  emptyDescription?: string;
  className?: string;
  sort?: DataTableSort;
  onSortChange?: (sort: DataTableSort) => void;
  selection?: DataTableSelection;
  mobileCard?: (row: T) => ReactNode;
}

function SortIcon({ active, direction }: { active: boolean; direction?: SortDirection }) {
  if (!active) return <ArrowUpDown className="h-3 w-3 text-ink-subtle" />;
  return direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  emptyTitle,
  emptyDescription,
  className,
  sort,
  onSortChange,
  selection,
  mobileCard,
}: DataTableProps<T>) {
  const selectAllRef = useRef<HTMLInputElement | null>(null);
  const selectedKeys = selection?.selectedKeys ?? new Set<string>();
  const allSelected = rows.length > 0 && rows.every((row) => selectedKeys.has(rowKey(row)));
  const someSelected = rows.some((row) => selectedKeys.has(rowKey(row)));

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected && !allSelected;
    }
  }, [allSelected, someSelected]);

  if (loading) {
    return (
      <div className={cn("space-y-2 rounded-xl border border-line bg-surface p-4", className)}>
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} className={className} />;
  }

  function toggleAll() {
    if (!selection) return;
    const next = new Set(selection.selectedKeys);
    if (allSelected) {
      for (const row of rows) next.delete(rowKey(row));
    } else {
      for (const row of rows) next.add(rowKey(row));
    }
    selection.onChange(next);
  }

  function toggleRow(row: T) {
    if (!selection) return;
    const key = rowKey(row);
    const next = new Set(selection.selectedKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    selection.onChange(next);
  }

  function headerContent(column: DataTableColumn<T>) {
    if (!column.sortable || !onSortChange) return column.header;
    const active = sort?.key === column.key;
    return (
      <button
        type="button"
        className="inline-flex items-center gap-1 text-left"
        onClick={() =>
          onSortChange({
            key: column.key,
            direction: active && sort?.direction === "asc" ? "desc" : "asc",
          })
        }
      >
        {column.header}
        <SortIcon active={active} direction={sort?.direction} />
      </button>
    );
  }

  const table = (
    <div className={cn("overflow-x-auto rounded-xl border border-line bg-surface", className)}>
      <table className="w-full min-w-[540px] border-collapse text-left text-sm">
        <thead className="border-b border-line bg-surface-subtle text-xs font-semibold text-ink-muted">
          <tr>
            {selection ? (
              <th className="w-10 px-3 py-3">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  aria-label={selection.selectAllLabel}
                  checked={allSelected}
                  onChange={toggleAll}
                  className="h-3.5 w-3.5 accent-[var(--color-brand)]"
                />
              </th>
            ) : null}
            {columns.map((col) => (
              <th key={col.key} className={cn("px-4 py-3", col.headerClassName, col.className)}>
                {headerContent(col)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => {
            const key = rowKey(row);
            return (
              <tr key={key} className="transition-colors hover:bg-surface-subtle">
                {selection ? (
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label={selection.selectRowLabel(row)}
                      checked={selection.selectedKeys.has(key)}
                      onChange={() => toggleRow(row)}
                      className="h-3.5 w-3.5 accent-[var(--color-brand)]"
                    />
                  </td>
                ) : null}
                {columns.map((col) => (
                  <td key={col.key} className={cn("px-4 py-3 text-ink-muted", col.className)}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  if (!mobileCard) return table;

  return (
    <>
      <div className="space-y-2 md:hidden">
        {rows.map((row) => {
          const key = rowKey(row);
          return (
            <div key={key} className="rounded-xl border border-line bg-surface p-3">
              {selection ? (
                <label className="mb-2 flex items-center gap-2 text-xs text-ink-muted">
                  <input
                    type="checkbox"
                    aria-label={selection.selectRowLabel(row)}
                    checked={selection.selectedKeys.has(key)}
                    onChange={() => toggleRow(row)}
                    className="h-3.5 w-3.5 accent-[var(--color-brand)]"
                  />
                  {selection.selectRowLabel(row)}
                </label>
              ) : null}
              {mobileCard(row)}
            </div>
          );
        })}
      </div>
      <div className="hidden md:block">{table}</div>
    </>
  );
}
