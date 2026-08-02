import { describe, expect, it } from "bun:test";
import { safeReturnTo } from "./return-to";

describe("safeReturnTo", () => {
  it("keeps internal paths", () => {
    expect(safeReturnTo("/workspaces?resumeQr=1")).toBe("/workspaces?resumeQr=1");
  });

  it("rejects external and malformed redirects", () => {
    expect(safeReturnTo("https://evil.example")).toBe("/dashboard");
    expect(safeReturnTo("//evil.example")).toBe("/dashboard");
    expect(safeReturnTo("/\\evil.example")).toBe("/dashboard");
    expect(safeReturnTo("/dashboard\nSet-Cookie: evil")).toBe("/dashboard");
  });
});
