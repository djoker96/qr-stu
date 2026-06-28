import { describe, expect, test } from "bun:test";
import { createHash, randomBytes } from "node:crypto";

// Test the core hashing + parsing logic without DB dependency.
// DB integration tests would need PostgreSQL running.

const KEY_PREFIX_LIVE = "qr_live_";
const KEY_PREFIX_TEST = "qr_test_";
const VALID_PREFIXES = [KEY_PREFIX_LIVE, KEY_PREFIX_TEST];

function randomBase62(length: number): string {
  const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  const bytes = randomBytes(length);
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[bytes[i]! % 62];
  }
  return result;
}

function hashKey(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

function formatRawKey(prefix: string, random: string): string {
  return `${prefix}${random}`;
}

function parseRawKey(raw: string): { prefix: string; randomPart: string } | null {
  const prefix = VALID_PREFIXES.find((p) => raw.startsWith(p));
  if (!prefix) return null;
  const randomPart = raw.slice(prefix.length);
  if (randomPart.length < 16) return null;
  return { prefix, randomPart };
}

describe("API key format", () => {
  test("generated key has correct prefix and length", () => {
    const randomPart = randomBase62(24);
    const rawKey = formatRawKey(KEY_PREFIX_LIVE, randomPart);
    expect(rawKey.startsWith("qr_live_")).toBe(true);
    expect(rawKey.length).toBe(8 + 24); // "qr_live_" + random
  });

  test("test prefix also works", () => {
    const randomPart = randomBase62(24);
    const rawKey = formatRawKey(KEY_PREFIX_TEST, randomPart);
    expect(rawKey.startsWith("qr_test_")).toBe(true);
  });

  test("parse valid key returns prefix and random part", () => {
    const randomPart = randomBase62(24);
    const rawKey = formatRawKey(KEY_PREFIX_LIVE, randomPart);
    const parsed = parseRawKey(rawKey);
    expect(parsed).not.toBeNull();
    expect(parsed!.prefix).toBe(KEY_PREFIX_LIVE);
    expect(parsed!.randomPart).toBe(randomPart);
  });

  test("parse invalid prefix returns null", () => {
    expect(parseRawKey("invalid_key_abc")).toBeNull();
  });

  test("parse key with short random part returns null", () => {
    expect(parseRawKey("qr_live_short")).toBeNull();
  });

  test("sha256 hash is deterministic", () => {
    const key = "qr_live_test_key_123";
    const hash1 = hashKey(key);
    const hash2 = hashKey(key);
    expect(hash1).toBe(hash2);
  });

  test("different keys produce different hashes", () => {
    const hash1 = hashKey("qr_live_key_a");
    const hash2 = hashKey("qr_live_key_b");
    expect(hash1).not.toBe(hash2);
  });

  test("two random keys are different (extremely high probability)", () => {
    const k1 = formatRawKey(KEY_PREFIX_LIVE, randomBase62(24));
    const k2 = formatRawKey(KEY_PREFIX_LIVE, randomBase62(24));
    expect(k1).not.toBe(k2);
  });

  test("key roundtrip: format → parse → verify hash", () => {
    const randomPart = randomBase62(24);
    const rawKey = formatRawKey(KEY_PREFIX_LIVE, randomPart);

    const parsed = parseRawKey(rawKey);
    expect(parsed).not.toBeNull();

    // Reconstruct from parsed parts
    const reconstructed = formatRawKey(parsed!.prefix, parsed!.randomPart);
    expect(reconstructed).toBe(rawKey);

    // Hash matches
    const hash = hashKey(rawKey);
    const rehash = hashKey(reconstructed);
    expect(rehash).toBe(hash);
  });
});
