import {
  DataTable,
  type DataTableColumn,
  type DataTableSelection,
  type DataTableSort,
  ErrorState,
  Pagination,
  type PaginationLabels,
} from "@app/ui";
import type { ReactNode } from "react";
import type { AdminListPagination } from "../lib/use-admin-list.js";
import { AdminPage } from "./AdminPage.js";

export interface AdminListPageProps<T> {
  title: string;
  description?: string;
  filters?: ReactNode;
  actions?: ReactNode;
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  emptyTitle: string;
  emptyDescription?: string;
  error?: unknown;
  errorTitle: string;
  errorMessage: string;
  onRetry?: () => void;
  retryLabel: string;
  pagination?: AdminListPagination | null;
  onPageChange?: (page: number) => void;
  paginationLabels?: PaginationLabels;
  sort?: DataTableSort;
  onSortChange?: (sort: DataTableSort) => void;
  selection?: DataTableSelection;
  mobileCard?: (row: T) => ReactNode;
  bulkActions?: ReactNode;
}

export function AdminListPage<T>({
  title,
  description,
  filters,
  actions,
  columns,
  rows,
  rowKey,
  loading,
  emptyTitle,
  emptyDescription,
  error,
  errorTitle,
  errorMessage,
  onRetry,
  retryLabel,
  pagination,
  onPageChange,
  paginationLabels,
  sort,
  onSortChange,
  selection,
  mobileCard,
  bulkActions,
}: AdminListPageProps<T>) {
  return (
    <AdminPage title={title} description={description} actions={actions}>
      {filters ? <div className="flex flex-wrap items-center gap-2">{filters}</div> : null}
      {bulkActions}
      {error ? (
        <ErrorState
          title={errorTitle}
          message={errorMessage}
          onRetry={onRetry}
          retryLabel={retryLabel}
        />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={rowKey}
          loading={loading}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          sort={sort}
          onSortChange={onSortChange}
          selection={selection}
          mobileCard={mobileCard}
        />
      )}
      {pagination && onPageChange && paginationLabels ? (
        <Pagination
          page={pagination.page}
          totalPages={Math.max(1, pagination.totalPages)}
          hasNext={pagination.hasNext}
          onPageChange={onPageChange}
          labels={paginationLabels}
        />
      ) : null}
    </AdminPage>
  );
}
