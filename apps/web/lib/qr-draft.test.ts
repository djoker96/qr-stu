import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  QR_DRAFT_STORAGE_KEY,
  clearPersonalQrDraft,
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

  it("discards private artwork on logout without deleting ordinary drafts", () => {
    const logo = "data:image/svg+xml;base64," + btoa('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0L1 1"/></svg>');
    expect(saveQrDraft({ type: "url", pendingArtwork: { logo } })).toBe(true);
    clearPersonalQrDraft();
    expect(storage.getItem(QR_DRAFT_STORAGE_KEY)).toBeNull();
    expect(saveQrDraft({ type: "url" })).toBe(true);
    clearPersonalQrDraft();
    expect(readQrDraft()).toEqual({ type: "url" });
  });

  it("transfers only bounded, embedded artwork and never overwrites a good draft with an invalid file", () => {
    const svg = (body: string) => "data:image/svg+xml;base64," + btoa(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
    const logo = svg('<path d="M0 0H10V10Z"/>');
    const background = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
    const state = { pendingArtwork: { background, logo } };
    expect(saveQrDraft(state, 1000)).toBe(true);
    const raw = storage.getItem(QR_DRAFT_STORAGE_KEY)!;
    expect(JSON.parse(sanitizeQrDraft(raw, 1100)!).state).toEqual(state);
    for (const input of ["https://attacker.test/x.png", "data:image/png;base64,YQ==", svg("<script/>"),
      svg('<image href="file.svg"/>'), svg("<style>@import 'other.css'</style>"), svg("<animate/>")]) {
      expect(saveQrDraft({ pendingArtwork: { logo: input } }, 1200)).toBe(false);
      expect(sanitizeQrDraft(raw.replace(logo, input), 1200)).toBeNull();
    }
    expect(saveQrDraft({ ...state, name: "x".repeat(1024 * 1024) }, 1200)).toBe(false);
    expect(readQrDraft(1200)).toEqual(state);
    storage.setItem(QR_DRAFT_STORAGE_KEY, raw.replace(logo, "https://attacker.test/x"));
    expect(readQrDraft(1200)).toBeNull();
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
