import { describe, expect, test } from "bun:test";
import { validateWorkspaceName, WorkspaceNameError } from "../src/workspace.ts";

describe("workspace settings validation", () => {
  test("trims a valid workspace name before saving", () => {
    expect(validateWorkspaceName("  QR Studio  ")).toBe("QR Studio");
  });

  test("rejects an empty workspace name", () => {
    expect(() => validateWorkspaceName(" \t ")).toThrow(WorkspaceNameError);
  });
});
