import { describe, expect, it } from "vitest";
import { type AdminAuditContext, recordAdminAudit } from "./admin-audit.js";

describe("recordAdminAudit", () => {
  it("redacts sensitive metadata before insert", async () => {
    let captured: Record<string, unknown> | null = null;
    const db = {
      insert: () => ({
        values: async (values: Record<string, unknown>) => {
          captured = values;
        },
      }),
    } as unknown as Parameters<typeof recordAdminAudit>[0];
    const context: AdminAuditContext = {
      actorId: "usr_admin",
      requestId: "req_1",
      ip: "127.0.0.1",
      userAgent: "vitest",
    };

    await recordAdminAudit(db, context, {
      actorEmail: "admin@tutoro.test",
      action: "SYSTEM_SETTINGS_UPDATED",
      targetType: "settings",
      targetId: "system",
      metadata: { password: "should-hide", nested: { token: "also-hide" }, keep: "ok" },
    });

    expect(captured).not.toBeNull();
    const values = captured as unknown as {
      metadata: Record<string, unknown>;
      actorEmail: string;
    };
    expect(values.metadata).toEqual({
      password: "***",
      nested: { token: "***" },
      keep: "ok",
    });
    expect(values.actorEmail).toBe("admin@tutoro.test");
  });
});
