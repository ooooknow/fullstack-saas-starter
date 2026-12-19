import { describe, expect, it } from "vitest";
import { ROLE_PERMISSIONS } from "./permissions";

describe("ROLE_PERMISSIONS", () => {
  it("grants all admin permissions to ADMIN and none to USER", () => {
    expect(ROLE_PERMISSIONS.ADMIN).toContain("users.write");
    expect(ROLE_PERMISSIONS.ADMIN).toContain("settings.write");
    expect(ROLE_PERMISSIONS.USER).toEqual([]);
  });
});
