import { describe, expect, test } from "bun:test";
import {
  generateToken,
  hashToken,
  checkToken,
  type StoredToken,
} from "../src/tokens.ts";

describe("tokens (hash + TTL + one-time)", () => {
  test("generateToken returns raw + matching sha256 hash", () => {
    const { raw, hash } = generateToken();
    expect(raw.length).toBeGreaterThanOrEqual(32);
    expect(hash).toBe(hashToken(raw));
    expect(hash).not.toBe(raw);
    expect(/^[0-9a-f]{64}$/.test(hash)).toBe(true);
  });

  test("two tokens differ", () => {
    expect(generateToken().raw).not.toBe(generateToken().raw);
  });

  test("hashToken is deterministic", () => {
    expect(hashToken("abc")).toBe(hashToken("abc"));
  });

  const now = new Date("2026-06-14T12:00:00Z");
  const future = new Date("2026-06-14T13:00:00Z");
  const past = new Date("2026-06-14T11:00:00Z");

  test("valid: hash matches, not expired, not consumed", () => {
    const { raw, hash } = generateToken();
    const stored: StoredToken = { tokenHash: hash, expiresAt: future, consumedAt: null };
    expect(checkToken(stored, raw, now)).toBe("valid");
  });

  test("invalid: no record", () => {
    expect(checkToken(null, "anything", now)).toBe("invalid");
  });

  test("invalid: hash mismatch", () => {
    const { hash } = generateToken();
    const stored: StoredToken = { tokenHash: hash, expiresAt: future, consumedAt: null };
    expect(checkToken(stored, "wrong-raw", now)).toBe("invalid");
  });

  test("expired: past expiry (clock inject)", () => {
    const { raw, hash } = generateToken();
    const stored: StoredToken = { tokenHash: hash, expiresAt: past, consumedAt: null };
    expect(checkToken(stored, raw, now)).toBe("expired");
  });

  test("consumed: already used → cannot reuse", () => {
    const { raw, hash } = generateToken();
    const stored: StoredToken = { tokenHash: hash, expiresAt: future, consumedAt: past };
    expect(checkToken(stored, raw, now)).toBe("consumed");
  });
});
