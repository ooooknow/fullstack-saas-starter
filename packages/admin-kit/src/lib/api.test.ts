import { describe, expect, it } from "vitest";
import { formatDateTime, redactPayload } from "./api";

describe("admin api helpers", () => {
  it("returns invalid date strings as-is", () => {
    expect(formatDateTime("not-a-date", "zh")).toBe("not-a-date");
  });

  it("redacts sensitive keys recursively", () => {
    expect(
      redactPayload({
        token: "secret",
        nested: { email: "learner@example.com", keep: "ok" },
        list: [{ card: "4242" }],
      }),
    ).toEqual({
      token: "***",
      nested: { email: "***", keep: "ok" },
      list: [{ card: "***" }],
    });
  });
});
