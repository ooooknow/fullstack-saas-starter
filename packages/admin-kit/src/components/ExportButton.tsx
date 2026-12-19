import { Button } from "@app/ui";
import { type ExportColumn, exportRows } from "../lib/export.js";

export interface ExportButtonProps<T> {
  rows: readonly T[];
  columns: readonly ExportColumn<T>[];
  filename: string;
  label: string;
  format?: "csv" | "json";
  disabled?: boolean;
}

export function ExportButton<T>({
  rows,
  columns,
  filename,
  label,
  format = "csv",
  disabled = false,
}: ExportButtonProps<T>) {
  return (
    <Button
      size="sm"
      variant="secondary"
      disabled={disabled || rows.length === 0}
      onClick={() => exportRows({ rows, columns, filename, format })}
    >
      {label}
    </Button>
  );
}
