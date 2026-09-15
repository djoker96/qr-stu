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
  test("empty password should not verify against non-empty hash", () => {
    const { hash, salt } = hashQrPassword("secret123");
    // BUG: empty password might match a hash created from empty
    const result = verifyQrPassword("", hash, salt);
    expect(result).toBe(false);
  });

  test("unicode password works correctly", () => {
    const raw = "mật_khẩu_tiếng_Việt_!@#$%";
    const { hash, salt } = hashQrPassword(raw);
    expect(verifyQrPassword(raw, hash, salt)).toBe(true);
    // Different unicode should not match
    expect(verifyQrPassword("MẬT_KHẨU_TIẾNG_VIỆT_!@#$%", hash, salt)).toBe(false);
  });

  test("whitespace password security", () => {
    const { hash, salt } = hashQrPassword("  ");
    // Empty trimmed password should not match
    expect(verifyQrPassword("", hash, salt)).toBe(false);
  });

  test("very long password (1000+ chars)", () => {
    const longPw = "a".repeat(2000);
    const { hash, salt } = hashQrPassword(longPw);
    expect(verifyQrPassword(longPw, hash, salt)).toBe(true);
    expect(verifyQrPassword("a".repeat(1999), hash, salt)).toBe(false);
  });
});

test("QR access token hết hạn và mất hiệu lực khi đổi mật khẩu", () => {
  const secret = "test-secret-that-is-at-least-32-characters";
  const token = createQrAccessToken("qr-1", "hash-a", 1_000, secret);
  expect(verifyQrAccessToken(token, "qr-1", "hash-a", 1_001, secret)).toBe(true);
  expect(verifyQrAccessToken(token, "qr-1", "hash-b", 1_001, secret)).toBe(false);
  expect(verifyQrAccessToken(token, "qr-1", "hash-a", 301_001, secret)).toBe(false);
});
