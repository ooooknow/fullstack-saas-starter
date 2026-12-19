"use client";

import { ChevronDown } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Badge, cn } from "./primitives.js";

export interface UserMenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  onClick: () => void;
}

export interface UserMenuProps {
  name: string;
  subtitle?: string;
  badge?: string;
  items: readonly UserMenuItem[];
  placement?: "top" | "bottom";
  className?: string;
}

export function UserMenu({
  name,
  subtitle,
  badge,
  items,
  placement = "top",
  className,
}: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const initial = (name.trim()[0] ?? "U").toUpperCase();

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-surface px-2.5 py-2 text-left transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-foreground">
          {initial}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-xs font-semibold text-ink">{name}</span>
            {badge ? (
              <Badge
                variant={badge.toUpperCase().includes("PRO") ? "success" : "default"}
                className="px-1.5 py-0 text-[10px]"
              >
                {badge}
              </Badge>
            ) : null}
          </span>
          {subtitle ? (
            <span className="block truncate text-[11px] text-ink-subtle">{subtitle}</span>
          ) : null}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-150",
            open ? "rotate-180" : "",
          )}
        />
      </button>

      {open ? (
        <div
          role="menu"
          className={cn(
            "absolute z-40 w-full min-w-[200px] rounded-xl border border-line bg-surface p-1.5 shadow-lg",
            placement === "top" ? "right-0 bottom-full mb-2" : "top-full right-0 mt-2",
          )}
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
              className={cn(
                "flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors",
                item.danger
                  ? "text-danger-foreground hover:bg-danger-soft"
                  : "text-ink-muted hover:bg-surface-muted hover:text-ink",
              )}
            >
              {item.icon ? <span className="shrink-0">{item.icon}</span> : null}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
