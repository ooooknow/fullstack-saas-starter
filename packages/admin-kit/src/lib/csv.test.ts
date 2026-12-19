import { describe, expect, it } from "vitest";
import { csvToRecords, parseCsv } from "./csv";

describe("csv parsers", () => {
  it("parses quoted commas, escaped quotes and CRLF", () => {
    expect(parseCsv('\uFEFFname,note\r\n"A, B","line1\n""line2"""\r\n')).toEqual([
      ["name", "note"],
      ["A, B", 'line1\n"line2"'],
    ]);
  });

  it("maps rows to records by header", () => {
    expect(csvToRecords("email,name\na@example.com,Alice\n")).toEqual([
      { email: "a@example.com", name: "Alice" },
    ]);
  });
});
