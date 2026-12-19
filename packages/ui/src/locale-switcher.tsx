"use client";

import { Check, ChevronDown, Languages } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "./primitives.js";

export interface LocaleSwitcherProps<T extends string = string> {
  locale: T;
  options: readonly { value: T; label: string }[];
  onChange: (next: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function LocaleSwitcher<T extends string = string>({
  locale,
  options,
  onChange,
  ariaLabel = "Switch language",
  className,
}: LocaleSwitcherProps<T>) {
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

  const currentOption = options.find((o) => o.value === locale) ?? options[0];
  if (!currentOption) return null;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <Languages className="h-3.5 w-3.5 shrink-0 text-ink-subtle" />
        <span>{currentOption.label}</span>
        <ChevronDown
          className={cn(
            "h-3 w-3 shrink-0 text-ink-subtle transition-transform duration-150",
            open ? "rotate-180" : "",
          )}
        />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute top-full right-0 z-40 mt-1.5 min-w-[132px] rounded-xl border border-line bg-surface p-1 shadow-lg"
        >
          {options.map((opt) => {
            const active = opt.value === locale;
            return (
              <button
                key={opt.value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setOpen(false);
                  onChange(opt.value);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                  active
                    ? "bg-surface-muted text-ink"
                    : "text-ink-muted hover:bg-surface-muted/70 hover:text-ink",
                )}
              >
                <span>{opt.label}</span>
                {active ? <Check className="h-3.5 w-3.5 shrink-0 text-ink" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
