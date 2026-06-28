/**
 * TDD: QR creation request body construction.
 *
 * Bug: wizard doesn't send password/expiry/scanLimit to API
 * even when those switches are ON.
 */
import { describe, expect, test } from "bun:test";

interface WizardState {
  name: string;
  url: string;
  folderId: string;
  fileId: string;
  fileName: string;
  type: string;
  expiry: boolean;
  expiryDate: string;
  password: boolean;
  passwordValue: string;
  limit: boolean;
  scanLimit: number;
}

function buildCreateBody(state: WizardState): Record<string, unknown> {
  const body: Record<string, unknown> = {
    mode: "dynamic",
    name: state.name || "Ma QR moi",
    destination: state.url,
    folderId: state.folderId || undefined,
  };

  if (state.password && state.passwordValue) {
    body.password = state.passwordValue;
  }
  if (state.expiry && state.expiryDate) {
    body.expiresAt = state.expiryDate;
  }
  if (state.limit && state.scanLimit > 0) {
    body.scanLimit = state.scanLimit;
  }

  return body;
}

describe("QR creation body", () => {
  const baseState: WizardState = {
    name: "Test QR",
    url: "https://example.com",
    folderId: "",
    fileId: "",
    fileName: "",
    type: "url",
    expiry: false,
    expiryDate: "",
    password: false,
    passwordValue: "",
    limit: false,
    scanLimit: 100,
  };

  test("includes password when password protection is ON", () => {
    const state = { ...baseState, password: true, passwordValue: "secret123" };
    const body = buildCreateBody(state);
    expect(body.password).toBe("secret123");
  });

  test("does not include password when protection is OFF", () => {
    const state = { ...baseState, password: false, passwordValue: "" };
    const body = buildCreateBody(state);
    expect(body.password).toBeUndefined();
  });

  test("includes expiresAt when expiry is ON", () => {
    const state = { ...baseState, expiry: true, expiryDate: "2026-12-31" };
    const body = buildCreateBody(state);
    expect(body.expiresAt).toBe("2026-12-31");
  });

  test("includes scanLimit when limit is ON", () => {
    const state = { ...baseState, limit: true, scanLimit: 500 };
    const body = buildCreateBody(state);
    expect(body.scanLimit).toBe(500);
  });

  test("all options OFF means no extras", () => {
    const body = buildCreateBody(baseState);
    expect(body.password).toBeUndefined();
    expect(body.expiresAt).toBeUndefined();
    expect(body.scanLimit).toBeUndefined();
  });
});
