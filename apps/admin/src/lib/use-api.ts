import { useCallback, useEffect, useRef, useState } from "react";

export type ApiResourceStatus = "loading" | "success" | "error";

export interface ApiResource<T> {
  data: T | null;
  status: ApiResourceStatus;
  error: unknown;
  reload: () => void;
}

interface ResourceState<T> {
  data: T | null;
  status: ApiResourceStatus;
  error: unknown;
}

/**
 * admin 包未安装 TanStack Query（离线环境不允许新增依赖），
 * 这里用 apiClient + useEffect 自写等价轻量 hook：
 * - key 或 tick 变化自动重新取数（tick 由 reload 自增）；
 * - 卸载 / 请求过期后丢弃响应，避免竞态覆盖与 setState-after-unmount。
 */
export function useApiResource<T>(key: string, fetcher: () => Promise<T>): ApiResource<T> {
  const [tick, setTick] = useState(0);
  const requestKey = `${key}#${tick}`;

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const requestKeyRef = useRef(requestKey);
  requestKeyRef.current = requestKey;

  const [state, setState] = useState<ResourceState<T>>({
    data: null,
    status: "loading",
    error: null,
  });

  useEffect(() => {
    const issuedKey = requestKey;
    let cancelled = false;
    setState((prev) => ({ data: prev.data, status: "loading", error: null }));

    fetcherRef.current().then(
      (data) => {
        if (cancelled || requestKeyRef.current !== issuedKey) return;
        setState({ data, status: "success", error: null });
      },
      (error: unknown) => {
        if (cancelled || requestKeyRef.current !== issuedKey) return;
        setState({ data: null, status: "error", error });
      },
    );

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const reload = useCallback(() => setTick((prev) => prev + 1), []);

  return { data: state.data, status: state.status, error: state.error, reload };
}
