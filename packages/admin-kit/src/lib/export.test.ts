import { describe, expect, it } from "vitest";
import { type ExportColumn, exportRowsToCsv } from "./export";

interface Row {
  id: string;
  name: string;
  note: string | null;
}

const columns: ExportColumn<Row>[] = [
  { key: "id", header: "ID", value: (row) => row.id },
  { key: "name", header: "Name", value: (row) => row.name },
  { key: "note", header: "Note", value: (row) => row.note },
];

describe("exportRowsToCsv", () => {
  it("adds BOM, escapes commas/quotes/newlines and preserves null as empty", () => {
    const csv = exportRowsToCsv(
      [
        { id: "1", name: "A, B", note: 'line1\n"line2"' },
        { id: "2", name: "C", note: null },
      ],
      columns,
    );
    expect(csv.startsWith("\uFEFFID,Name,Note\r\n")).toBe(true);
    expect(csv).toContain('1,"A, B","line1\n""line2"""');
    expect(csv).toContain("2,C,\r\n");
  });
});
