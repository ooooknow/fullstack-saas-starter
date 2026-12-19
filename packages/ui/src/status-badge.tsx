import type { ReactNode } from "react";
import { Badge } from "./primitives.js";

export type StatusTone = "default" | "success" | "warning" | "danger" | "info";

export interface StatusBadgeProps {
  label: ReactNode;
  tone?: StatusTone;
  className?: string;
}

export function StatusBadge({ label, tone = "default", className }: StatusBadgeProps) {
  return (
    <Badge variant={tone} className={className}>
      {label}
    </Badge>
  );
}
