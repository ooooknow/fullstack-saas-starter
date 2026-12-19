import { describe, expect, it } from "vitest";
import { assertCanChangeRole, assertCanChangeStatus } from "./admin.guard.js";

const target = (role: "USER" | "ADMIN", status: "ACTIVE" | "DISABLED" = "ACTIVE") => ({
  id: "usr_target",
  role,
  status,
});

describe("admin governance guards", () => {
  it("blocks self role change and self disable", () => {
    expect(() =>
      assertCanChangeRole({
        actorId: "usr_target",
        target: target("ADMIN"),
        nextRole: "USER",
        activeAdminCount: 5,
      }),
    ).toThrow(/cannot change your own/i);
    expect(() =>
      assertCanChangeStatus({
        actorId: "usr_target",
        target: target("ADMIN"),
        nextStatus: "DISABLED",
        activeAdminCount: 5,
      }),
    ).toThrow(/cannot disable your own/i);
  });

  it("protects the last active admin from demotion or disable", () => {
    expect(() =>
      assertCanChangeRole({
        actorId: "usr_actor",
        target: target("ADMIN"),
        nextRole: "USER",
        activeAdminCount: 1,
      }),
    ).toThrow(/at least one active admin/i);
    expect(() =>
      assertCanChangeStatus({
        actorId: "usr_actor",
        target: target("ADMIN"),
        nextStatus: "DELETED",
        activeAdminCount: 1,
      }),
    ).toThrow(/at least one active admin/i);
  });

  it("allows normal admin changes when another admin remains", () => {
    expect(() =>
      assertCanChangeRole({
        actorId: "usr_actor",
        target: target("ADMIN"),
        nextRole: "USER",
        activeAdminCount: 2,
      }),
    ).not.toThrow();
    expect(() =>
      assertCanChangeStatus({
        actorId: "usr_actor",
        target: target("USER"),
        nextStatus: "DISABLED",
        activeAdminCount: 2,
      }),
    ).not.toThrow();
  });
});
