import type { ReactNode } from "react";

export interface ExportColumn<T> {
  key: string;
  header: string;
  value: (row: T) => ReactNode | string | number | boolean | null | undefined;
}

function cellText(value: ReactNode | string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
}

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function exportRowsToCsv<T>(
  rows: readonly T[],
  columns: readonly ExportColumn<T>[],
): string {
  const header = columns.map((column) => escapeCsv(column.header)).join(",");
  const lines = rows.map((row) =>
    columns.map((column) => escapeCsv(cellText(column.value(row)))).join(","),
  );
  return `\uFEFF${[header, ...lines].join("\r\n")}\r\n`;
}

export function downloadTextFile(filename: string, content: string, mime: string): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function exportRows<T>(params: {
  rows: readonly T[];
  columns: readonly ExportColumn<T>[];
  filename: string;
  format?: "csv" | "json";
}): void {
  const format = params.format ?? "csv";
  if (format === "json") {
    const data = params.rows.map((row) =>
      Object.fromEntries(params.columns.map((column) => [column.key, column.value(row)])),
    );
    downloadTextFile(params.filename, JSON.stringify(data, null, 2), "application/json");
    return;
  }
  downloadTextFile(
    params.filename,
    exportRowsToCsv(params.rows, params.columns),
    "text/csv;charset=utf-8",
  );
}
