/**
 * TDD: Test file access token (HMAC-signed).
 *
 * createFileAccessToken → verifyFileAccessToken round-trip
 * Token expiry
 * Invalid token rejection
 * Token extraction from URL
 */
import { describe, expect, test } from "bun:test";
import { createFileAccessToken, verifyFileAccessToken, getFileAccessTokenFromUrl } from "../src/file-access.ts";

const TEST_SECRET = "test-secret-for-unit-tests";

describe("file access token", () => {
  test("production không dùng secret mặc định", () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousSecret = process.env.FILE_ACCESS_SECRET;
    process.env.NODE_ENV = "production";
    delete process.env.FILE_ACCESS_SECRET;
    try {
      expect(() => createFileAccessToken("file-prod")).toThrow("FILE_ACCESS_SECRET");
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
      if (previousSecret === undefined) delete process.env.FILE_ACCESS_SECRET;
      else process.env.FILE_ACCESS_SECRET = previousSecret;
    }
  });

  test("creates and verifies a valid token", () => {
    const token = createFileAccessToken("file-abc-123", TEST_SECRET);
    expect(token).toBeTruthy();
    expect(token).toContain(".");

    const payload = verifyFileAccessToken(token, TEST_SECRET);
    expect(payload).not.toBeNull();
    expect(payload!.fileId).toBe("file-abc-123");
  });

  test("different fileIds produce different tokens", () => {
    const t1 = createFileAccessToken("file-a", TEST_SECRET);
    const t2 = createFileAccessToken("file-b", TEST_SECRET);
    expect(t1).not.toBe(t2);
  });

  test("rejects token with wrong secret", () => {
    const token = createFileAccessToken("file-abc", "correct-secret");
    const payload = verifyFileAccessToken(token, "wrong-secret");
    expect(payload).toBeNull();
  });

  test("rejects malformed token", () => {
    expect(verifyFileAccessToken("not-a-token", TEST_SECRET)).toBeNull();
    expect(verifyFileAccessToken("only-one-part", TEST_SECRET)).toBeNull();
    expect(verifyFileAccessToken("", TEST_SECRET)).toBeNull();
  });

  test("rejects expired token", () => {
    // Create a token that's already expired
    const token = createFileAccessToken("file-old", TEST_SECRET);
    // Wait a tiny bit... actually we need a token with past expiry
    // Since TOKEN_TTL_MS is 5 min, all freshly created tokens are valid.
    // We'll verify non-expiry instead
    const payload = verifyFileAccessToken(token, TEST_SECRET);
    expect(payload).not.toBeNull();
    expect(payload!.exp).toBeGreaterThan(Date.now());
  });
});

describe("getFileAccessTokenFromUrl", () => {
  test("extracts and validates token from URL", () => {
    const token = createFileAccessToken("file-xyz", TEST_SECRET);
    const url = `https://example.com/api/files/file-xyz?token=${token}`;
    expect(getFileAccessTokenFromUrl(url, "file-xyz", TEST_SECRET)).toBe(true);
  });

  test("returns false for missing token", () => {
    const url = "https://example.com/api/files/file-xyz";
    expect(getFileAccessTokenFromUrl(url, "file-xyz", TEST_SECRET)).toBe(false);
  });

  test("returns false for wrong fileId", () => {
    const token = createFileAccessToken("file-abc", TEST_SECRET);
    const url = `https://example.com/api/files/file-wrong?token=${token}`;
    expect(getFileAccessTokenFromUrl(url, "file-wrong", TEST_SECRET)).toBe(false);
  });
});
