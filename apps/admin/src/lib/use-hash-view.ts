import { useCallback, useEffect, useState } from "react";
import { ADMIN_VIEW_ORDER, type AdminViewKey } from "../components/AdminShell";

function parseHashView(): AdminViewKey {
  const raw = window.location.hash.replace(/^#\/?/, "");
  return (ADMIN_VIEW_ORDER as readonly string[]).includes(raw) ? (raw as AdminViewKey) : "overview";
}

/** 轻量 hash 路由：支持刷新保持当前视图、前进后退与深链（#/users）。 */
export function useHashView(): [AdminViewKey, (next: AdminViewKey) => void] {
  const [view, setView] = useState<AdminViewKey>(() => parseHashView());

  useEffect(() => {
    const onHashChange = () => setView(parseHashView());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const navigate = useCallback((next: AdminViewKey) => {
    if (parseHashView() !== next) {
      window.location.hash = `/${next}`;
    }
    setView(next);
  }, []);

  return [view, navigate];
}
