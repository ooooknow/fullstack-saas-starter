import type { FastifyReply } from "fastify";

export interface CsvColumn<T> {
  key: string;
  header: string;
  value: (row: T) => string | number | boolean | null | undefined;
}

function cell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildCsv<T>(rows: readonly T[], columns: readonly CsvColumn<T>[]): string {
  const header = columns.map((column) => cell(column.header)).join(",");
  const lines = rows.map((row) => columns.map((column) => cell(column.value(row))).join(","));
  return `\uFEFF${[header, ...lines].join("\r\n")}\r\n`;
}

export function sendCsv<T>(
  reply: FastifyReply,
  filename: string,
  rows: readonly T[],
  columns: readonly CsvColumn<T>[],
): void {
  reply
    .header("content-type", "text/csv; charset=utf-8")
    .header("content-disposition", `attachment; filename="${filename.replace(/"/g, "")}"`)
    .send(buildCsv(rows, columns));
}
