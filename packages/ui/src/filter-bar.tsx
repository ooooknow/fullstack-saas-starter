import type { ReactNode } from "react";
import { Button, cn } from "./primitives.js";

export interface FilterBarProps {
  children: ReactNode;
  onSubmit?: () => void;
  onReset?: () => void;
  submitLabel?: string;
  resetLabel?: string;
  className?: string;
}

/** 统一筛选栏：负责表单提交、重置按钮与响应式换行。 */
export function FilterBar({
  children,
  onSubmit,
  onReset,
  submitLabel,
  resetLabel,
  className,
}: FilterBarProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      {children}
      {onSubmit && submitLabel ? (
        <Button type="submit" size="sm" variant="secondary">
          {submitLabel}
        </Button>
      ) : null}
      {onReset && resetLabel ? (
        <Button type="button" size="sm" variant="ghost" onClick={onReset}>
          {resetLabel}
        </Button>
      ) : null}
    </form>
  );
}
