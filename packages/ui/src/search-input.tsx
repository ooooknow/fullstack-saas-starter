"use client";

import { Search, X } from "lucide-react";
import type { ChangeEvent, InputHTMLAttributes } from "react";
import { cn, Input } from "./primitives.js";

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  clearLabel: string;
  onClear?: () => void;
}

export function SearchInput({
  className,
  clearLabel,
  onClear,
  value,
  onChange,
  ...props
}: SearchInputProps) {
  const hasValue = typeof value === "string" && value.length > 0;
  return (
    <div className="relative min-w-0">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
      />
      <Input
        type="search"
        className={cn("h-9 w-full pl-9 pr-8", className)}
        value={value}
        onChange={onChange}
        {...props}
      />
      {hasValue ? (
        <button
          type="button"
          aria-label={clearLabel}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-subtle hover:text-ink"
          onClick={() => {
            onClear?.();
            if (onChange) {
              const event = {
                target: { value: "" },
              } as unknown as ChangeEvent<HTMLInputElement>;
              onChange(event);
            }
          }}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}
