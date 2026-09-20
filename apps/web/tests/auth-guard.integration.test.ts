import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { createSession } from "@qr/auth";
import { resolveUserFromToken } from "../lib/auth-guard.ts";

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
  await sql`TRUNCATE user_sessions, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: "g@x.vn", country: "VN" }).returning();
  userId = u!.id;
});
afterAll(async () => {
  await sql.end();
});

// db type khớp getDb() return — dùng chung drizzle instance.
const asDb = db as unknown as Parameters<typeof resolveUserFromToken>[0];

d("auth-guard resolveUserFromToken", () => {
  test("token hợp lệ → trả user (không lộ status/passwordHash)", async () => {
    const { token } = await createSession(db, userId);
    const u = await resolveUserFromToken(asDb, token);
    expect(u?.id).toBe(userId);
    expect(u?.email).toBe("g@x.vn");
    expect(u?.country).toBe("VN");
    expect("status" in (u ?? {})).toBe(false);
    expect("passwordHash" in (u ?? {})).toBe(false);
  });

  test("không có token → null", async () => {
    expect(await resolveUserFromToken(asDb, null)).toBeNull();
  });

  test("token rác → null", async () => {
    expect(await resolveUserFromToken(asDb, "nope")).toBeNull();
  });

  test("user bị soft-delete → null (chặn truy cập)", async () => {
    const { token } = await createSession(db, userId);
    await db.update(schema.users).set({ status: "deleted" }).where(eq(schema.users.id, userId));
    expect(await resolveUserFromToken(asDb, token)).toBeNull();
  });
});
