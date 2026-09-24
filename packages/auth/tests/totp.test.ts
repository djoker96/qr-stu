import { describe, expect, test } from "bun:test";
import {
  generateSecret,
  generateTOTP,
  verifyTOTP,
  base32Decode,
  base32Encode,
  generateBackupCodes,
  consumeBackupCode,
  otpauthUrl,
} from "../src/totp.ts";

describe("TOTP (RFC 6238)", () => {
  test("base32 round-trip", () => {
    const buf = Buffer.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(base32Decode(base32Encode(buf)).equals(buf)).toBe(true);
  });

  test("RFC 6238 test vector (SHA1)", () => {
    // secret ascii "12345678901234567890" → base32
    const secret = base32Encode(Buffer.from("12345678901234567890"));
    // T=59 → counter 1 → code 287082
    expect(generateTOTP(secret, new Date(59 * 1000))).toBe("287082");
  });

  test("authenticator setup uses the current brand", () => {
    const url = otpauthUrl("JBSWY3DPEHPK3PXP", "admin@qr-stu.com");
    expect(url).toContain("otpauth://totp/QR-stu.com%3Aadmin%40qr-stu.com?");
    expect(new URL(url).searchParams.get("issuer")).toBe("QR-stu.com");
  });

  test("generated code verifies at same time", () => {
    const secret = generateSecret();
    const now = new Date(1_700_000_000_000);
    expect(verifyTOTP(secret, generateTOTP(secret, now), now)).toBe(true);
  });

  test("wrong code fails", () => {
    const secret = generateSecret();
    expect(verifyTOTP(secret, "000000", new Date(1_700_000_000_000))).toBe(false);
  });

  test("window tolerates ±1 step clock drift", () => {
    const secret = generateSecret();
    const t = new Date(1_700_000_000_000);
    const code = generateTOTP(secret, t);
    const driftBack = new Date(t.getTime() - 30_000);
    expect(verifyTOTP(secret, code, driftBack, 1)).toBe(true);
    const driftFar = new Date(t.getTime() - 90_000);
    expect(verifyTOTP(secret, code, driftFar, 1)).toBe(false);
  });

  test("backup codes: 10 raw + hashed, consume one-time", () => {
    const { raw, hashed } = generateBackupCodes();
    expect(raw.length).toBe(10);
    expect(hashed.length).toBe(10);
    expect(hashed).not.toContain(raw[0]);
    const after = consumeBackupCode(hashed, raw[0]!);
    expect(after).not.toBeNull();
    expect(after!.length).toBe(9);
    // reuse cùng code trên list đã bỏ → null
    expect(consumeBackupCode(after!, raw[0]!)).toBeNull();
  });

  test("consume unknown backup code → null", () => {
    const { hashed } = generateBackupCodes();
    expect(consumeBackupCode(hashed, "deadbeef")).toBeNull();
  });
});
