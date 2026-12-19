"use client";

import type { AdminSearchItem, AdminSearchResponse } from "@app/contract";
import { cn } from "@app/ui";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { apiClient } from "../lib/api.js";
import { useI18n } from "../providers/I18nProvider.js";
import type { AdminViewKey } from "./AdminShell.js";

export interface AdminCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (target: AdminViewKey) => void;
}

const TYPE_KEY = {
  user: "adminSearch.type.user",
  feedback: "adminSearch.type.feedback",
  audit: "adminSearch.type.audit",
} as const;

export function AdminCommandPalette({ open, onClose, onNavigate }: AdminCommandPaletteProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<AdminSearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setItems([]);
      setActiveIndex(0);
      return;
    }
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open || query.trim().length < 1) {
      setItems([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      apiClient
        .request<AdminSearchResponse>(
          `/api/v1/admin/search?q=${encodeURIComponent(query.trim())}&limit=8`,
        )
        .then((res) => {
          if (cancelled) return;
          setItems(res.items);
          setActiveIndex(0);
        })
        .catch(() => {
          if (!cancelled) setItems([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((index) => Math.min(items.length - 1, index + 1));
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((index) => Math.max(0, index - 1));
        return;
      }
      if (event.key === "Enter" && items[activeIndex]) {
        event.preventDefault();
        onNavigate(items[activeIndex].target);
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, items, onClose, onNavigate, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]">
      <button
        type="button"
        aria-label={t("common.closeDialog")}
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <div className="relative w-full max-w-xl overflow-hidden rounded-xl border border-line bg-surface shadow-2xl">
        <div className="flex items-center gap-2 border-b border-line px-3">
          <Search className="h-4 w-4 text-ink-subtle" />
          <input
            ref={inputRef}
            className="h-11 flex-1 border-0 bg-transparent px-0 text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
            placeholder={t("adminSearch.placeholder")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={t("adminSearch.placeholder")}
          />
        </div>
        <div className="max-h-80 overflow-y-auto p-2">
          {loading ? (
            <p className="px-3 py-6 text-center text-xs text-ink-subtle">
              {t("adminSearch.loading")}
            </p>
          ) : items.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-ink-subtle">
              {query.trim() ? t("adminSearch.empty") : t("adminSearch.hint")}
            </p>
          ) : (
            items.map((item, index) => (
              <button
                key={`${item.type}:${item.id}`}
                type="button"
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs",
                  index === activeIndex ? "bg-surface-muted text-ink" : "text-ink-muted",
                )}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => {
                  onNavigate(item.target);
                  onClose();
                }}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{item.title}</span>
                  {item.subtitle ? (
                    <span className="block truncate text-[11px] text-ink-subtle">
                      {item.subtitle}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] text-ink-subtle">
                  {t(TYPE_KEY[item.type])}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
