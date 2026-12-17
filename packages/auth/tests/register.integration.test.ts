import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { registerUser, verifyEmail, EMAIL_VERIFY_TTL_MS } from "../src/register.ts";
import { createSession, validateSession } from "../src/session.ts";
import { AllowAllCaptcha } from "../src/turnstile.ts";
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

// Spy email sender — bắt raw token gửi đi.
class SpyEmail implements EmailSender {
  verifications: { to: string; raw: string }[] = [];
  welcomes: string[] = [];
  async sendVerification(to: string, raw: string) {
    this.verifications.push({ to, raw });
  }
  async sendWelcome(to: string) {
    this.welcomes.push(to);
  }
  async sendPasswordReset() {}
  async sendMagicLink() {}
}

const captcha = new AllowAllCaptcha();

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE email_verification_tokens, users RESTART IDENTITY CASCADE`;
});
afterAll(async () => {
  await sql.end();
});

d("register + email verify", () => {
  test("happy path: creates unverified user + sends verify token", async () => {
    const email = new SpyEmail();
    const r = await registerUser(
      db,
      { email: "New@X.vn", password: "Longenough1!", captchaToken: "t" },
      { captcha, email },
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.createdUserId).toBeTruthy();
      expect(r.verificationEmailSent).toBe(true);
    }
    const [u] = await db.select().from(schema.users).where(eq(schema.users.email, "new@x.vn"));
    expect(u).toBeTruthy();
    expect(u!.emailVerifiedAt).toBeNull();
    expect(u!.passwordHash).not.toBeNull();
    expect(email.verifications.length).toBe(1);
  });

  test("captcha fail → no user created", async () => {
    const email = new SpyEmail();
    const r = await registerUser(
      db,
      { email: "x@x.vn", password: "Longenough1!", captchaToken: "t" },
      { captcha: { verify: async () => false }, email },
    );
    expect(r).toEqual({ ok: false, reason: "captcha" });
    const rows = await db.select().from(schema.users);
    expect(rows.length).toBe(0);
  });

  test("weak password rejected", async () => {
    const r = await registerUser(
      db,
      { email: "x@x.vn", password: "short", captchaToken: "t" },
      { captcha, email: new SpyEmail() },
    );
    expect(r).toEqual({ ok: false, reason: "weak_password" });
  });

  test("duplicate email → generic ok, no dup, no second email (anti-enumeration)", async () => {
    const email = new SpyEmail();
    await registerUser(db, { email: "dup@x.vn", password: "Longenough1!", captchaToken: "t" }, { captcha, email });
    const r = await registerUser(db, { email: "dup@x.vn", password: "Longenough1!", captchaToken: "t" }, { captcha, email });
    expect(r).toEqual({ ok: true, createdUserId: null, verificationEmailSent: false });
    const rows = await db.select().from(schema.users).where(eq(schema.users.email, "dup@x.vn"));
    expect(rows.length).toBe(1);
    expect(email.verifications.length).toBe(1); // chỉ lần đầu
  });

  test("verify token → emailVerifiedAt set, token consumed (one-time)", async () => {
    const email = new SpyEmail();
    await registerUser(db, { email: "v@x.vn", password: "Longenough1!", captchaToken: "t" }, { captcha, email });
    const raw = email.verifications[0]!.raw;
    const r1 = await verifyEmail(db, raw);
    expect(r1.status).toBe("verified");
    if (r1.status === "verified") expect(r1.userId).toBeTruthy();
    const [u] = await db.select().from(schema.users).where(eq(schema.users.email, "v@x.vn"));
    expect(u!.emailVerifiedAt).not.toBeNull();
    // reuse → consumed
    expect((await verifyEmail(db, raw)).status).toBe("consumed");
  });

  test("email delivery failure keeps the new account recoverable", async () => {
    const failingEmail = new SpyEmail();
    failingEmail.sendVerification = async () => { throw new Error("delivery down"); };
    const r = await registerUser(
      db,
      { email: "delivery@x.vn", password: "Longenough1!", captchaToken: "t" },
      { captcha, email: failingEmail },
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.createdUserId).toBeTruthy();
      expect(r.verificationEmailSent).toBe(false);
    }
  });

  test("first verification revokes every session and clears the unverified password", async () => {
    const email = new SpyEmail();
    const registered = await registerUser(
      db,
      { email: "sessions@x.vn", password: "Longenough1!", captchaToken: "t" },
      { captcha, email },
    );
    if (!registered.ok || !registered.createdUserId) throw new Error("registration failed");
    const current = await createSession(db, registered.createdUserId);
    const other = await createSession(db, registered.createdUserId);

    const result = await verifyEmail(db, email.verifications[0]!.raw);

    expect(result.status).toBe("verified");
    expect(await validateSession(db, current.token)).toBeNull();
    expect(await validateSession(db, other.token)).toBeNull();
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, registered.createdUserId));
    expect(user!.passwordHash).toBeNull();
  });

  test("bad token → invalid", async () => {
    expect((await verifyEmail(db, "nope")).status).toBe("invalid");
  });

  test("expired token → expired", async () => {
    const email = new SpyEmail();
    const past = new Date(Date.now() - EMAIL_VERIFY_TTL_MS - 1000);
    await registerUser(
      db,
      { email: "e@x.vn", password: "Longenough1!", captchaToken: "t" },
      { captcha, email, now: past },
    );
    expect((await verifyEmail(db, email.verifications[0]!.raw)).status).toBe("expired");
  });
});
