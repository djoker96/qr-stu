import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import {
  createSession,
  validateSession,
  invalidateSession,
  invalidateAllSessions,
  invalidateSessionById,
  listSessions,
  SESSION_TTL_MS,
} from "../src/session.ts";

const url = process.env.TEST_DATABASE_URL ?? "";
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });

async function reachable(): Promise<boolean> {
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

beforeAll(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE user_sessions, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: `sess${Date.now()}@x.vn` }).returning();
  userId = u!.id;
});

afterAll(async () => {
  await sql.end();
});

d("session (DB, sliding 30d)", () => {
  test("create → validate returns user", async () => {
    const { token } = await createSession(db, userId);
    const v = await validateSession(db, token);
    expect(v?.userId).toBe(userId);
  });

  test("unverified active user can create and use a session", async () => {
    const [user] = await db.insert(schema.users).values({ email: `pending${Date.now()}@x.vn` }).returning();
    const { token } = await createSession(db, user!.id);
    expect((await validateSession(db, token))?.userId).toBe(user!.id);
  });

  test("expired session → null and is deleted", async () => {
    const past = new Date(Date.now() - SESSION_TTL_MS - 1000);
    const { token, sessionId } = await createSession(db, userId, {}, past);
    const v = await validateSession(db, token);
    expect(v).toBeNull();
    const rows = (await listSessions(db, userId)).filter((s) => s.id === sessionId);
    expect(rows.length).toBe(0);
  });

  test("sliding renewal extends expiry on use", async () => {
    const earlier = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000); // 10 ngày trước
    const { token, expiresAt: first } = await createSession(db, userId, {}, earlier);
    const v = await validateSession(db, token); // now
    expect(v!.expiresAt.getTime()).toBeGreaterThan(first.getTime());
  });

  test("invalidate one session → validate null", async () => {
    const { token } = await createSession(db, userId);
    await invalidateSession(db, token);
    expect(await validateSession(db, token)).toBeNull();
  });

  test("invalidateSessionById removes only that session", async () => {
    const a = await createSession(db, userId);
    const b = await createSession(db, userId);
    await invalidateSessionById(db, userId, a.sessionId);
    expect(await validateSession(db, a.token)).toBeNull();
    expect(await validateSession(db, b.token)).not.toBeNull();
  });

  test("invalidateAll revokes every session (đổi pass)", async () => {
    const a = await createSession(db, userId);
    const b = await createSession(db, userId);
    await invalidateAllSessions(db, userId);
    expect(await validateSession(db, a.token)).toBeNull();
    expect(await validateSession(db, b.token)).toBeNull();
  });

  test("unknown token → null", async () => {
    expect(await validateSession(db, "nope")).toBeNull();
  });
});
