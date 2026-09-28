/**
 * TDD: Edge cases for QR password verification.
 *
 * Bug hypothesis: empty password passes verification
 * if the stored hash was created from an empty string.
 * Security issue: QR with empty password is unprotected.
 */
import { describe, expect, test } from "bun:test";
import { createQrAccessToken, hashQrPassword, verifyQrAccessToken, verifyQrPassword } from "../src/password.ts";

describe("QR password edge cases", () => {
  test("new hashes use the versioned slow KDF format", async () => {
    const { hash, salt } = await hashQrPassword("secret123");
    expect(hash).toStartWith("pbkdf2-sha256-v1$");
    expect(salt).toMatch(/^[a-f0-9]{32}$/);
    expect(await verifyQrPassword("secret123", hash, salt)).toBe(true);
  });

  test("legacy SHA-256 hashes remain verifiable during migration", async () => {
    expect(await verifyQrPassword(
      "secret",
      "bede90386d450cea8b77b822f8887065e4e5abf132c2f9dccfcc7fbd4cba5e35",
      "salt",
    )).toBe(true);
  });

  test("empty password should not verify against non-empty hash", async () => {
    const { hash, salt } = await hashQrPassword("secret123");
    // BUG: empty password might match a hash created from empty
    const result = await verifyQrPassword("", hash, salt);
    expect(result).toBe(false);
  });

  test("unicode password works correctly", async () => {
    const raw = "mật_khẩu_tiếng_Việt_!@#$%";
    const { hash, salt } = await hashQrPassword(raw);
    expect(await verifyQrPassword(raw, hash, salt)).toBe(true);
    // Different unicode should not match
    expect(await verifyQrPassword("MẬT_KHẨU_TIẾNG_VIỆT_!@#$%", hash, salt)).toBe(false);
  });

  test("whitespace password security", async () => {
    const { hash, salt } = await hashQrPassword("  ");
    // Empty trimmed password should not match
    expect(await verifyQrPassword("", hash, salt)).toBe(false);
  });

  test("very long password (1000+ chars)", async () => {
    const longPw = "a".repeat(2000);
    const { hash, salt } = await hashQrPassword(longPw);
    expect(await verifyQrPassword(longPw, hash, salt)).toBe(true);
    expect(await verifyQrPassword("a".repeat(1999), hash, salt)).toBe(false);
  });
});

test("QR access token hết hạn và mất hiệu lực khi đổi mật khẩu", () => {
  const secret = "test-secret-that-is-at-least-32-characters";
  const token = createQrAccessToken("qr-1", "hash-a", 1_000, secret);
  expect(verifyQrAccessToken(token, "qr-1", "hash-a", 1_001, secret)).toBe(true);
  expect(verifyQrAccessToken(token, "qr-1", "hash-b", 1_001, secret)).toBe(false);
  expect(verifyQrAccessToken(token, "qr-1", "hash-a", 301_001, secret)).toBe(false);
});
