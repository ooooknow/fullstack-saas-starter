"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import { cn } from "./primitives.js";

export interface DetailDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
  widthClassName?: string;
}

export function DetailDrawer({
  open,
  onClose,
  title,
  description,
  closeLabel,
  children,
  footer,
  widthClassName = "max-w-xl",
}: DetailDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label={closeLabel}
        className="absolute inset-0 bg-black/30"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "relative flex h-full w-full flex-col border-l border-line bg-surface shadow-xl",
          widthClassName,
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line p-4">
          <div className="min-w-0 space-y-1">
            <h2 className="truncate text-base font-semibold text-ink">{title}</h2>
            {description ? <p className="text-xs text-ink-subtle">{description}</p> : null}
          </div>
          <button
            type="button"
            aria-label={closeLabel}
            className="rounded-lg p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
        {footer ? <footer className="border-t border-line p-4">{footer}</footer> : null}
      </aside>
    </div>
  );
}
