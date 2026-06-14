import { describe, expect, test } from "bun:test";
import {
  checkPermission,
  requirePermission,
  ForbiddenError,
  PERMISSIONS,
  type MemberRole,
  type Action,
} from "../src/permissions.ts";

describe("permissions matrix", () => {
  test("owner có mọi quyền (*)", () => {
    const all: Action[] = [
      "workspace:delete",
      "member:role",
      "qr:write",
      "billing:write",
      "analytics:read",
    ];
    for (const a of all) expect(checkPermission("owner", a)).toBe(true);
  });

  test("editor: qr:write yes, billing/member deny", () => {
    expect(checkPermission("editor", "qr:write")).toBe(true);
    expect(checkPermission("editor", "qr:read")).toBe(true);
    expect(checkPermission("editor", "billing:read")).toBe(false);
    expect(checkPermission("editor", "member:invite")).toBe(false);
    expect(checkPermission("editor", "workspace:delete")).toBe(false);
  });

  test("analyst: chỉ read", () => {
    expect(checkPermission("analyst", "analytics:read")).toBe(true);
    expect(checkPermission("analyst", "qr:read")).toBe(true);
    expect(checkPermission("analyst", "qr:write")).toBe(false);
  });

  test("billing: chỉ billing", () => {
    expect(checkPermission("billing", "billing:write")).toBe(true);
    expect(checkPermission("billing", "qr:read")).toBe(false);
  });

  test("admin: quản lý team + qr nhưng KHÔNG xóa workspace / billing:write", () => {
    expect(checkPermission("admin", "member:invite")).toBe(true);
    expect(checkPermission("admin", "qr:write")).toBe(true);
    expect(checkPermission("admin", "workspace:delete")).toBe(false);
    expect(checkPermission("admin", "billing:write")).toBe(false);
  });

  test("requirePermission throw ForbiddenError khi thiếu quyền", () => {
    expect(() => requirePermission("analyst", "qr:write")).toThrow(ForbiddenError);
    expect(() => requirePermission("owner", "workspace:delete")).not.toThrow();
  });

  test("mọi role có entry trong matrix", () => {
    const roles: MemberRole[] = ["owner", "admin", "editor", "analyst", "billing"];
    for (const r of roles) expect(PERMISSIONS[r]).toBeDefined();
  });
});
