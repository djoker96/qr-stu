import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  QR_DRAFT_STORAGE_KEY,
  readQrDraft,
  saveQrDraft,
  sanitizeQrDraft,
  QR_DRAFT_TTL_MS,
} from "./qr-draft";

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

describe("qr draft storage", () => {
  const storage = new MemoryStorage();

  beforeEach(() => {
    Object.defineProperty(globalThis, "window", { value: { localStorage: storage }, configurable: true });
    storage.removeItem(QR_DRAFT_STORAGE_KEY);
  });
  afterEach(() => {
    Reflect.deleteProperty(globalThis, "window");
  });

  it("round-trips a draft and strips secrets", () => {
    expect(saveQrDraft({
      type: "wifi",
      advanced: { password: "qr-secret" },
      contents: { wifi: { password: "wifi-secret", identity: "user", anonymousIdentity: "anon" } },
    }, 1000)).toBe(true);
    expect(readQrDraft(1000)).toEqual({
      type: "wifi",
      advanced: { password: "" },
      contents: { wifi: { password: "", identity: "", anonymousIdentity: "" } },
    });
  });

  it("expires and removes stale drafts", () => {
    expect(saveQrDraft({ type: "url" }, 1000)).toBe(true);
    expect(readQrDraft(1000 + 7 * 24 * 60 * 60 * 1000)).toBeNull();
    expect(storage.getItem(QR_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it("fails closed for unserialisable state", () => {
    const state: Record<string, unknown> = {};
    state.self = state;
    expect(saveQrDraft(state, 1000)).toBe(false);
  });

  it("sanitizes transferred drafts without extending expiry or accepting oversized input", () => {
    const raw = JSON.stringify({ version: 1, updatedAt: 1000, expiresAt: 1000 + QR_DRAFT_TTL_MS, state: { advanced: { password: "secret" } } });
    const result = JSON.parse(sanitizeQrDraft(raw, 2000)!);
    expect(result.expiresAt).toBe(1000 + QR_DRAFT_TTL_MS);
    expect(result.state.advanced.password).toBe("");
    expect(sanitizeQrDraft(raw, 1000 + QR_DRAFT_TTL_MS)).toBeNull();
    expect(sanitizeQrDraft("x".repeat(1024 * 1024 + 1))).toBeNull();
    expect(sanitizeQrDraft(raw, 500)).toBeNull();
  });
});
