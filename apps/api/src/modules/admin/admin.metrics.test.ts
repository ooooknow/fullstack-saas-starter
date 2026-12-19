import { describe, expect, it } from "vitest";
import { computeRetention } from "./admin.metrics.js";

const at = (iso: string) => new Date(iso);

describe("computeRetention", () => {
  it("counts only events inside the Dn window and complete observation windows", () => {
    const users = [
      { id: "u1", createdAt: at("2026-12-01T00:00:00.000Z") },
      { id: "u2", createdAt: at("2026-12-10T00:00:00.000Z") },
    ];
    const events = [
      { userId: "u1", createdAt: at("2026-12-02T01:00:00.000Z") },
      { userId: "u1", createdAt: at("2026-12-08T02:00:00.000Z") },
      { userId: "u1", createdAt: at("2026-12-31T03:00:00.000Z") },
      { userId: "u2", createdAt: at("2026-12-12T00:00:00.000Z") },
    ];

    const result = computeRetention(users, events, at("2027-01-02T00:00:00.000Z"));

    expect(result.bases).toEqual({ d1: 2, d7: 2, d30: 1 });
    expect(result.retention).toEqual({ d1: 1, d7: 1, d30: 1 });
  });

  it("does not count later activity as D1/D7/D30 retention", () => {
    const users = [{ id: "u1", createdAt: at("2026-12-01T00:00:00.000Z") }];
    const events = [
      { userId: "u1", createdAt: at("2026-12-03T00:00:00.000Z") },
      { userId: "u1", createdAt: at("2026-12-20T00:00:00.000Z") },
    ];

    const result = computeRetention(users, events, at("2027-01-02T00:00:00.000Z"));

    expect(result.retention).toEqual({ d1: 0, d7: 0, d30: 0 });
  });
});
