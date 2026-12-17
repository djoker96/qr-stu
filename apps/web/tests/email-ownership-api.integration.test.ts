import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import {
  registerUser, createSession, validateSession, requestMagicLink, verifyTwoFactorChallenge,
  requestPasswordReset, resetPassword, loginWithPassword, setupTotp, confirmTotp, generateTOTP, complete2faLogin,
  type EmailSender, type RateStore,
} from "@qr/auth";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("Mailbox API tests require an isolated TEST_DATABASE_URL");
process.env.DATABASE_URL = url;
const sql = postgres(url, { max: 2, onnotice: () => {} });
const db = drizzle(sql, { schema });
await sql`select 1`;
const jar = new Map<string, string>();
const written: { name: string; options: Record<string, unknown> | undefined }[] = [];
mock.module("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => jar.has(name) ? { value: jar.get(name)! } : undefined,
    set: (name: string, value: string, options?: Record<string, unknown>) => { jar.set(name, value); written.push({ name, options }); },
    delete: (name: string) => { jar.delete(name); },
  }),
}));
const { POST: verify } = await import("../app/api/auth/verify-email/route.ts");
const { POST: magicLogin } = await import("../app/api/auth/magic-link/consume/route.ts");

const ADDRESS = "mailbox-owner@example.com";
const OLD = "Unverified-password1!";
let userId: string;
let verification: string;
let magic: string;
let reset: string;
let oldSession: string;
let otherSession: string;
const sender: EmailSender = {
  async sendVerification(_to, raw) { verification = raw; },
  async sendMagicLink(_to, raw) { magic = raw; },
  async sendPasswordReset(_to, raw) { reset = raw; },
  async sendWelcome() {},
};
const rateStore = (): RateStore => ({
  incr: async () => 1, pexpire: async () => 1, pttl: async () => 60_000, del: async () => 1,
});

function request(token: unknown) {
  return new Request("http://127.0.0.1:4000/api/auth/proof", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }),
  });
}

beforeEach(async () => {
  await sql`TRUNCATE users RESTART IDENTITY CASCADE`;
  jar.clear(); written.length = 0;
  verification = ""; magic = ""; reset = "";
  const result = await registerUser(db, { email: ADDRESS, password: OLD, captchaToken: "synthetic" }, {
    captcha: { verify: async () => true }, email: sender,
  });
  if (!result.ok || !result.createdUserId) throw new Error("Synthetic registration failed");
  userId = result.createdUserId;
  oldSession = (await createSession(db, userId)).token;
  otherSession = (await createSession(db, userId)).token;
  jar.set("qr_session", oldSession);
});

afterAll(async () => { await sql.end(); });

describe("mailbox proof HTTP boundaries", () => {
  test("same-account verification rotates the cookie only after revoking prior credentials", async () => {
    const response = await verify(request(verification));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "verified", authenticated: true, passwordSetupRequired: true });
    const fresh = jar.get("qr_session")!;
    expect(fresh).not.toBe(oldSession);
    expect((await validateSession(db, fresh))!.userId).toBe(userId);
    expect(await validateSession(db, oldSession)).toBeNull();
    expect(await validateSession(db, otherSession)).toBeNull();
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
    expect(user!.passwordHash).toBeNull();
    expect((await loginWithPassword(db, { email: ADDRESS, password: OLD }, {
      store: rateStore(), challengeSecret: "synthetic-test-secret",
    })).status).toBe("invalid");
    expect(written.find((c) => c.name === "qr_session")!.options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect((await db.select().from(schema.workspaces)).filter((w) => w.ownerId === userId)).toHaveLength(1);
  });

  test("a no-session browser verifies ownership without being automatically signed into the token account", async () => {
    jar.clear();
    const response = await verify(request(verification));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "verified", authenticated: false, passwordSetupRequired: true });
    expect(jar.has("qr_session")).toBe(false);
    expect(await db.select().from(schema.userSessions)).toHaveLength(0);
    await requestPasswordReset(db, ADDRESS, { email: sender });
    expect((await resetPassword(db, reset, "Owner-new-password1!")).status).toBe("ok");
  });

  test("verification cannot switch a browser signed into another account", async () => {
    const [other] = await db.insert(schema.users).values({ email: "other@example.com", emailVerifiedAt: new Date() }).returning();
    const unrelated = (await createSession(db, other!.id)).token;
    jar.set("qr_session", unrelated);
    const response = await verify(request(verification));
    expect((await response.json()).authenticated).toBe(false);
    expect(jar.get("qr_session")).toBe(unrelated);
    expect((await validateSession(db, unrelated))!.userId).toBe(other!.id);
    expect(await validateSession(db, oldSession)).toBeNull();
    expect(written).toHaveLength(0);
  });

  test("replay cannot mint another session or duplicate the personal workspace", async () => {
    expect((await verify(request(verification))).status).toBe(200);
    const fresh = jar.get("qr_session")!;
    const second = await verify(request(verification));
    expect(second.status).toBe(400);
    expect((await second.json()).status).toBe("consumed");
    expect(jar.get("qr_session")).toBe(fresh);
    expect(await db.select().from(schema.userSessions)).toHaveLength(1);
    expect((await db.select().from(schema.workspaces)).filter((w) => w.ownerId === userId)).toHaveLength(1);
  });

  test("invalid and expired input leaves the existing browser session and password intact", async () => {
    expect((await verify(request(null))).status).toBe(400);
    expect((await verify(request("invalid"))).status).toBe(400);
    await db.update(schema.emailVerificationTokens).set({ expiresAt: new Date(0) });
    const expired = await verify(request(verification));
    expect(expired.status).toBe(400);
    expect((await expired.json()).status).toBe("expired");
    expect(jar.get("qr_session")).toBe(oldSession);
    expect(await validateSession(db, oldSession)).not.toBeNull();
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
    expect(user!.passwordHash).not.toBeNull();
    expect(user!.emailVerifiedAt).toBeNull();
    expect(written).toHaveLength(0);
  });

  test("verification still requires MFA before a replacement session can be accepted", async () => {
    // A legacy pending token for an account that has since enabled MFA.
    await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, userId));
    const now = new Date();
    const setup = await setupTotp(db, userId, ADDRESS);
    await confirmTotp(db, userId, generateTOTP(setup.secret, now), now);
    jar.set("qr_session", (await createSession(db, userId, {}, now, true)).token);
    const response = await verify(request(verification));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "verified", authenticated: false, passwordSetupRequired: false, needsSecondFactor: true,
    });
    expect(jar.has("qr_session")).toBe(false);
    expect(written.some((c) => c.name === "qr_session")).toBe(false);
    const challenge = jar.get("qr_login_challenge")!;
    const secret = process.env.AUTH_SECRET!;
    expect(verifyTwoFactorChallenge(challenge, secret)!.method).toBe("email_verification");
    expect((await complete2faLogin(db, challenge, generateTOTP(setup.secret, now), {}, {
      store: rateStore(), challengeSecret: secret,
    })).status).toBe("ok");
  });

  test("first magic-link login accepts a fresh owner session and ends the old password", async () => {
    await requestMagicLink(db, ADDRESS, { email: sender });
    const response = await magicLogin(request(magic));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(jar.get("qr_session")).not.toBe(oldSession);
    expect((await validateSession(db, jar.get("qr_session")!))!.userId).toBe(userId);
    expect(await validateSession(db, oldSession)).toBeNull();
    expect(await validateSession(db, otherSession)).toBeNull();
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
    expect(user!.passwordHash).toBeNull();
  });
});
