import { describe, expect, test } from "bun:test";
import { hashPassword, verifyPassword } from "../src/password.ts";

describe("password (argon2id)", () => {
  test("hash round-trip: correct password verifies true", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(await verifyPassword(hash, "correct horse battery staple")).toBe(true);
  });

  test("wrong password verifies false", async () => {
    const hash = await hashPassword("s3cret-pass");
    expect(await verifyPassword(hash, "wrong-pass")).toBe(false);
  });

  test("hash is not plaintext and is argon2id", async () => {
    const pw = "do-not-store-plaintext";
    const hash = await hashPassword(pw);
    expect(hash).not.toContain(pw);
    expect(hash.startsWith("$argon2id$")).toBe(true);
  });

  test("same password hashes differently (random salt)", async () => {
    const a = await hashPassword("same");
    const b = await hashPassword("same");
    expect(a).not.toBe(b);
  });

  test("verify against malformed hash returns false, does not throw", async () => {
    expect(await verifyPassword("not-a-valid-hash", "x")).toBe(false);
  });
});
