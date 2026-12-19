import { useCallback, useEffect, useMemo, useState } from "react";
import { useApiResource } from "./use-api.js";

export type AdminListFilters = Record<string, string | undefined>;

export interface AdminListPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
}

export interface UseAdminListOptions<F extends AdminListFilters, T> {
  queryKey: string;
  initialFilters: F;
  pageSize?: number;
  request: (params: { filters: F; page: number; pageSize: number }) => Promise<T>;
  /** 默认 true：把筛选/分页写回当前 hash，支持刷新与分享 */
  syncHash?: boolean;
}

function readHashParams(): URLSearchParams {
  if (typeof window === "undefined") return new URLSearchParams();
  const query = window.location.hash.split("?")[1] ?? "";
  return new URLSearchParams(query);
}

function readHashFilters<F extends AdminListFilters>(initial: F): F {
  const params = readHashParams();
  const next = { ...initial };
  for (const key of Object.keys(initial) as (keyof F)[]) {
    const value = params.get(String(key));
    if (value !== null) next[key] = value as F[keyof F];
  }
  return next;
}

function readHashNumber(key: string, fallback: number): number {
  const value = Number(readHashParams().get(key));
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function writeHashState(params: URLSearchParams): void {
  if (typeof window === "undefined") return;
  const path = window.location.hash.split("?")[0] || "#/overview";
  const query = params.toString();
  window.history.replaceState(null, "", query ? `${path}?${query}` : path);
}

function extractPagination<T>(data: T | null): AdminListPagination | null {
  if (!data || typeof data !== "object" || !("pagination" in data)) return null;
  const pagination = (data as { pagination?: AdminListPagination }).pagination;
  return pagination ?? null;
}

export function useAdminList<F extends AdminListFilters, T>(options: UseAdminListOptions<F, T>) {
  const syncHash = options.syncHash ?? true;
  const initialPageSize = options.pageSize ?? 20;
  const [filters, setFiltersState] = useState<F>(() => readHashFilters(options.initialFilters));
  const [page, setPage] = useState(() => readHashNumber("page", 1));
  const [pageSize, setPageSize] = useState(() => readHashNumber("pageSize", initialPageSize));

  const requestKey = useMemo(
    () => `${options.queryKey}:${JSON.stringify(filters)}:${page}:${pageSize}`,
    [options.queryKey, filters, page, pageSize],
  );

  const resource = useApiResource<T>(requestKey, () =>
    options.request({ filters, page, pageSize }),
  );

  useEffect(() => {
    if (!syncHash) return;
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== "") params.set(key, String(value));
    }
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));
    writeHashState(params);
  }, [filters, page, pageSize, syncHash]);

  useEffect(() => {
    if (!syncHash) return;
    const onHashChange = () => {
      setFiltersState(readHashFilters(options.initialFilters));
      setPage(readHashNumber("page", 1));
      setPageSize(readHashNumber("pageSize", initialPageSize));
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [initialPageSize, options.initialFilters, syncHash]);

  const setFilter = useCallback(<K extends keyof F>(key: K, value: F[K]) => {
    setFiltersState((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }, []);

  const setFilters = useCallback((next: Partial<F>) => {
    setFiltersState((prev) => ({ ...prev, ...next }));
    setPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setFiltersState(options.initialFilters);
    setPage(1);
  }, [options.initialFilters]);

  return {
    ...resource,
    filters,
    setFilter,
    setFilters,
    resetFilters,
    page,
    setPage,
    pageSize,
    setPageSize,
    pagination: extractPagination(resource.data),
  };
}
