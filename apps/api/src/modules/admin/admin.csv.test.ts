import { describe, expect, it } from "vitest";
import { buildCsv } from "./admin.csv.js";

describe("buildCsv", () => {
  it("adds BOM and escapes quotes/commas/newlines", () => {
    const csv = buildCsv(
      [{ name: "A, B", note: 'line1\n"line2"', empty: null }],
      [
        { key: "name", header: "Name", value: (row) => row.name },
        { key: "note", header: "Note", value: (row) => row.note },
        { key: "empty", header: "Empty", value: (row) => row.empty },
      ],
    );
    expect(csv.startsWith("\uFEFFName,Note,Empty\r\n")).toBe(true);
    expect(csv).toContain('"A, B","line1\n""line2""",\r\n');
  });
});
