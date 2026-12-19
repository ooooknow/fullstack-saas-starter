import { Button } from "@app/ui";
import type { ReactNode } from "react";

export interface BulkActionBarProps {
  selectedCount: number;
  selectedLabel: string;
  totalLabel: string;
  clearLabel: string;
  onClear: () => void;
  children?: ReactNode;
}

export function BulkActionBar({
  selectedCount,
  selectedLabel,
  totalLabel,
  clearLabel,
  onClear,
  children,
}: BulkActionBarProps) {
  if (selectedCount <= 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-line bg-brand-soft px-3 py-2 text-xs">
      <span className="font-medium text-brand-foreground">
        {selectedLabel} · {totalLabel}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        <Button size="sm" variant="ghost" onClick={onClear}>
          {clearLabel}
        </Button>
      </div>
    </div>
  );
}
