import type { PaginationMeta, PaginationQuery } from "@starter/contract";

export function getPaginationOffset(query: PaginationQuery): {
  limit: number;
  offset: number;
} {
  const page = Math.max(1, query.page);
  const pageSize = Math.min(100, Math.max(1, query.pageSize));
  return {
    limit: pageSize,
    offset: (page - 1) * pageSize,
  };
}

export function buildPaginatedResult<T>(params: {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}): { items: T[]; pagination: PaginationMeta } {
  const safeTotal = Math.max(0, params.total);
  const totalPages = safeTotal === 0 ? 0 : Math.ceil(safeTotal / params.pageSize);
  return {
    items: params.items,
    pagination: {
      page: params.page,
      pageSize: params.pageSize,
      total: safeTotal,
      totalPages,
      hasNext: params.page < totalPages,
    },
  };
}
