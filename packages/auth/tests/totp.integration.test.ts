import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import {
  setupTotp,
  confirmTotp,
  verifyUserTotp,
  disableTotp,
  generateTOTP,
} from "../src/totp.ts";

const url = process.env.TEST_DATABASE_URL ?? "";
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });
async function reachable() {
  try {
    await sql`select 1`;
    return true;
  } catch {
    return false;
  }
}
const HAS_DB = await reachable();
const d = HAS_DB ? describe : describe.skip;

let userId: string;
beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE two_factor_secrets, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({
    email: `2fa${Date.now()}@x.vn`,
    emailVerifiedAt: new Date(),
  }).returning();
  userId = u!.id;
});
afterAll(async () => {
  await sql.end();
});

d("2FA TOTP (DB)", () => {
  test("setup → confirm enables 2FA; verify works", async () => {
    const now = new Date(1_700_000_000_000);
    const s = await setupTotp(db, userId, "a@x.vn");
    expect(s.backupCodes.length).toBe(10);
    // chưa confirm → verifyUserTotp false (chưa confirmedAt)
    expect(await verifyUserTotp(db, userId, generateTOTP(s.secret, now), now)).toBe(false);

    expect(await confirmTotp(db, userId, generateTOTP(s.secret, now), now)).toBe(true);
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
    expect(u!.twoFactorEnabled).toBe(true);

    expect(await verifyUserTotp(db, userId, generateTOTP(s.secret, now), now)).toBe(true);
  });

  test("confirm with wrong code fails", async () => {
    await setupTotp(db, userId, "a@x.vn");
    expect(await confirmTotp(db, userId, "000000", new Date(1_700_000_000_000))).toBe(false);
  });

  test("backup code login works once", async () => {
    const now = new Date(1_700_000_000_000);
    const s = await setupTotp(db, userId, "a@x.vn");
    await confirmTotp(db, userId, generateTOTP(s.secret, now), now);
    const code = s.backupCodes[0]!;
    expect(await verifyUserTotp(db, userId, code, now)).toBe(true);
    // reuse → fail
    expect(await verifyUserTotp(db, userId, code, now)).toBe(false);
  });

  test("disable removes 2FA", async () => {
    const now = new Date(1_700_000_000_000);
    const s = await setupTotp(db, userId, "a@x.vn");
    await confirmTotp(db, userId, generateTOTP(s.secret, now), now);
    expect(await disableTotp(db, userId, generateTOTP(s.secret, now), now)).toBe(true);
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
    expect(u!.twoFactorEnabled).toBe(false);
    expect(await verifyUserTotp(db, userId, generateTOTP(s.secret, now), now)).toBe(false);
  });

  test("a session cannot replace confirmed 2FA or disable it without the existing factor", async () => {
    const now = new Date(1_700_000_000_000);
    const setup = await setupTotp(db, userId, "a@x.vn");
    await confirmTotp(db, userId, generateTOTP(setup.secret, now), now);
    const [before] = await db.select().from(schema.twoFactorSecrets).where(eq(schema.twoFactorSecrets.userId, userId));
    await expect(setupTotp(db, userId, "a@x.vn")).rejects.toThrow("two_factor_already_enabled");
    expect(await disableTotp(db, userId, "", now)).toBe(false);
    expect(await disableTotp(db, userId, "invalid", now)).toBe(false);
    const [after] = await db.select().from(schema.twoFactorSecrets).where(eq(schema.twoFactorSecrets.userId, userId));
    expect(after).toEqual(before);
    expect(await verifyUserTotp(db, userId, generateTOTP(setup.secret, now), now)).toBe(true);
    expect(await disableTotp(db, userId, setup.backupCodes[0]!, now)).toBe(true);
    // A user can enroll a replacement only after proving possession and disabling.
    const replacement = await setupTotp(db, userId, "a@x.vn");
    expect(await confirmTotp(db, userId, generateTOTP(replacement.secret, now), now)).toBe(true);
    expect(await disableTotp(db, userId, setup.backupCodes[0]!, now)).toBe(false);
  });
});
