import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { loginWithOAuthGoogle } from "../src/oauth.ts";
import { hashPassword } from "../src/password.ts";
import { validateSession } from "../src/session.ts";

const url = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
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

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE login_history, oauth_accounts, user_sessions, users RESTART IDENTITY CASCADE`;
});
afterAll(async () => {
  await sql.end();
});

d("OAuth Google", () => {
  test("new user → create + link + session", async () => {
    const r = await loginWithOAuthGoogle(db, { providerUserId: "g-1", email: "New@X.vn", name: "N" });
    expect(r.created).toBe(true);
    expect(await validateSession(db, r.session.token)).not.toBeNull();
    const [u] = await db.select().from(schema.users).where(eq(schema.users.email, "new@x.vn"));
    expect(u!.emailVerifiedAt).not.toBeNull();
    const accts = await db.select().from(schema.oauthAccounts);
    expect(accts.length).toBe(1);
  });

  test("existing email → link, no new user", async () => {
    await db.insert(schema.users).values({ email: "e@x.vn", passwordHash: await hashPassword("longenough") });
    const r = await loginWithOAuthGoogle(db, { providerUserId: "g-2", email: "e@x.vn" });
    expect(r.linked).toBe(true);
    expect(r.created).toBe(false);
    const users = await db.select().from(schema.users).where(eq(schema.users.email, "e@x.vn"));
    expect(users.length).toBe(1);
  });

  test("returning oauth user → same user, no dup account", async () => {
    const r1 = await loginWithOAuthGoogle(db, { providerUserId: "g-3", email: "r@x.vn" });
    const r2 = await loginWithOAuthGoogle(db, { providerUserId: "g-3", email: "r@x.vn" });
    expect(r2.userId).toBe(r1.userId);
    expect(r2.created).toBe(false);
    expect(r2.linked).toBe(false);
    const accts = await db.select().from(schema.oauthAccounts);
    expect(accts.length).toBe(1);
  });

  test("login_history records oauth_google", async () => {
    const r = await loginWithOAuthGoogle(db, { providerUserId: "g-4", email: "h@x.vn" });
    const hist = await db.select().from(schema.loginHistory).where(eq(schema.loginHistory.userId, r.userId));
    expect(hist.some((h) => h.method === "oauth_google" && h.success)).toBe(true);
  });
});
