import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { requestPasswordReset, resetPassword, RESET_TTL_MS } from "../src/reset.ts";
import { requestMagicLink, consumeMagicLink, MAGIC_LINK_TTL_MS } from "../src/magic-link.ts";
import { hashPassword, verifyPassword } from "../src/password.ts";
import { createSession, validateSession } from "../src/session.ts";
import type { EmailSender } from "../src/email.ts";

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

class SpyEmail implements EmailSender {
  resets: string[] = [];
  magics: string[] = [];
  async sendVerification() {}
  async sendWelcome() {}
  async sendPasswordReset(_to: string, raw: string) {
    this.resets.push(raw);
  }
  async sendMagicLink(_to: string, raw: string) {
    this.magics.push(raw);
  }
}

let userId: string;
beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE password_reset_tokens, magic_link_tokens, user_sessions, users RESTART IDENTITY CASCADE`;
  const [u] = await db
    .insert(schema.users)
    .values({ emailVerifiedAt: new Date(), email: "u@x.vn", passwordHash: await hashPassword("oldpassword") })
    .returning();
  userId = u!.id;
});
afterAll(async () => {
  await sql.end();
});

d("reset password (revoke-all)", () => {
  test("request → reset → new pass works + ALL sessions revoked", async () => {
    const email = new SpyEmail();
    // tạo 2 session active trước
    const s1 = await createSession(db, userId);
    const s2 = await createSession(db, userId);

    await requestPasswordReset(db, "u@x.vn", { email });
    expect(email.resets.length).toBe(1);

    const r = await resetPassword(db, email.resets[0]!, "Brandnewpass1!");
    expect(r.status).toBe("ok");

    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
    expect(await verifyPassword(u!.passwordHash!, "Brandnewpass1!")).toBe(true);
    // revoke-all
    expect(await validateSession(db, s1.token)).toBeNull();
    expect(await validateSession(db, s2.token)).toBeNull();
  });

  test("unknown email → generic ok, no token, no mail", async () => {
    const email = new SpyEmail();
    const r = await requestPasswordReset(db, "ghost@x.vn", { email });
    expect(r).toEqual({ ok: true });
    expect(email.resets.length).toBe(0);
  });

  test("reset token one-time + expiry", async () => {
    const email = new SpyEmail();
    await requestPasswordReset(db, "u@x.vn", { email });
    const raw = email.resets[0]!;
    expect((await resetPassword(db, raw, "Brandnewpass1!")).status).toBe("ok");
    expect((await resetPassword(db, raw, "Anotherpass1!")).status).toBe("consumed");

    const email2 = new SpyEmail();
    const past = new Date(Date.now() - RESET_TTL_MS - 1000);
    await requestPasswordReset(db, "u@x.vn", { email: email2, now: past });
    expect((await resetPassword(db, email2.resets[0]!, "Xpassword1!")).status).toBe("expired");
  });

  test("bad token → invalid; weak pass rejected", async () => {
    expect((await resetPassword(db, "nope", "Brandnewpass1!")).status).toBe("invalid");
    const email = new SpyEmail();
    await requestPasswordReset(db, "u@x.vn", { email });
    expect((await resetPassword(db, email.resets[0]!, "short")).status).toBe("weak_password");
  });
});

d("magic link login", () => {
  test("request → consume → session; email verified", async () => {
    const email = new SpyEmail();
    await requestMagicLink(db, "u@x.vn", { email });
    expect(email.magics.length).toBe(1);
    const r = await consumeMagicLink(db, email.magics[0]!);
    expect(r.status).toBe("ok");
    if (r.status === "ok") expect(await validateSession(db, r.session.token)).not.toBeNull();
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
    expect(u!.emailVerifiedAt).not.toBeNull();
  });

  test("token reuse → consumed; expiry honored", async () => {
    const email = new SpyEmail();
    await requestMagicLink(db, "u@x.vn", { email });
    const raw = email.magics[0]!;
    expect((await consumeMagicLink(db, raw)).status).toBe("ok");
    expect((await consumeMagicLink(db, raw)).status).toBe("consumed");

    const email2 = new SpyEmail();
    const past = new Date(Date.now() - MAGIC_LINK_TTL_MS - 1000);
    await requestMagicLink(db, "u@x.vn", { email: email2, now: past });
    expect((await consumeMagicLink(db, email2.magics[0]!)).status).toBe("expired");
  });

  test("unknown email → generic ok, no token", async () => {
    const email = new SpyEmail();
    expect(await requestMagicLink(db, "ghost@x.vn", { email })).toEqual({ ok: true });
    expect(email.magics.length).toBe(0);
  });
});
