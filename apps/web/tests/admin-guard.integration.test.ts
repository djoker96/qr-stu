import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { createSession } from "@qr/auth";
import { resolveAdminAccessFromToken, resolveAdminFromToken } from "../lib/admin-guard.ts";

const url = process.env.TEST_DATABASE_URL ?? "";
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });

async function reachable() {
  try { await sql`select 1`; return true; } catch { return false; }
}
const HAS_DB = await reachable();
const d = HAS_DB ? describe : describe.skip;

let regularUserId: string;
let adminUserId: string;

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE user_sessions, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: "user@x.vn" }).returning();
  regularUserId = u!.id;
  const [a] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: "admin@x.vn", isAdmin: true, twoFactorEnabled: true }).returning();
  adminUserId = a!.id;
  await db.insert(schema.twoFactorSecrets).values({ userId: adminUserId, secret: "test", confirmedAt: new Date(Date.now() - 1000) });
});

afterAll(async () => { await sql.end(); });

d("resolveAdminFromToken", () => {
  const managerSession = () => createSession(db, adminUserId, { scope: "manager" }, new Date(), true);
  test("admin token → returns AdminUser with isAdmin:true", async () => {
    const { token } = await managerSession();
    const u = await resolveAdminFromToken(db, token);
    expect(u?.id).toBe(adminUserId);
    expect(u?.isAdmin).toBe(true);
  });

  test("regular user token → null", async () => {
    const { token } = await createSession(db, regularUserId);
    expect(await resolveAdminFromToken(db, token)).toBeNull();
  });

  test("dashboard session cannot access manager", async () => {
    const { token } = await createSession(db, adminUserId, {}, new Date(), true);
    expect(await resolveAdminFromToken(db, token)).toBeNull();
  });

  test("null token → null", async () => {
    expect(await resolveAdminFromToken(db, null)).toBeNull();
  });

  test("garbage token → null", async () => {
    expect(await resolveAdminFromToken(db, "garbage")).toBeNull();
  });

  test("suspended admin → null", async () => {
    const { token } = await managerSession();
    await db.update(schema.users).set({ status: "suspended" }).where(eq(schema.users.id, adminUserId));
    expect(await resolveAdminFromToken(db, token)).toBeNull();
  });

  test("isAdmin revoked mid-session → null", async () => {
    const { token } = await managerSession();
    await db.update(schema.users).set({ isAdmin: false }).where(eq(schema.users.id, adminUserId));
    expect(await resolveAdminFromToken(db, token)).toBeNull();
  });

  test("unverified admin token → null", async () => {
    const { token } = await managerSession();
    await db.update(schema.users).set({ emailVerifiedAt: null }).where(eq(schema.users.id, adminUserId));
    expect(await resolveAdminFromToken(db, token)).toBeNull();
    expect(await resolveAdminAccessFromToken(db, token)).toEqual({
      ok: false,
      error: "verification_required",
      status: 403,
    });
  });

  test("disabling or resetting 2FA revokes manager access", async () => {
    const { token } = await managerSession();
    await db.update(schema.twoFactorSecrets).set({ confirmedAt: new Date(Date.now() + 1000) }).where(eq(schema.twoFactorSecrets.userId, adminUserId));
    expect(await resolveAdminFromToken(db, token)).toBeNull();
  });
});
