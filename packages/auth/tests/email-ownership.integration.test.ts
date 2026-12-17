import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import { createRegistrationSession, registerUser, verifyEmail } from "../src/register.ts";
import { requestMagicLink, consumeMagicLink } from "../src/magic-link.ts";
import { requestPasswordReset, resetPassword } from "../src/reset.ts";
import { loginWithPassword, complete2faLogin } from "../src/login.ts";
import { createSession, validateSession } from "../src/session.ts";
import { setupTotp, confirmTotp, generateTOTP } from "../src/totp.ts";
import { verifyPassword } from "../src/password.ts";
import { verifyTwoFactorChallenge } from "../src/two-factor-challenge.ts";
import type { RateStore } from "../src/ratelimit.ts";
import type { EmailSender } from "../src/email.ts";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("Ownership tests require an isolated TEST_DATABASE_URL");
const sql = postgres(url, { max: 2, onnotice: () => {} });
const db = drizzle(sql, { schema });
await sql`select 1`;
const ADDRESS = "mailbox-owner@example.com";
const OLD = "Before-mailbox-proof1!";
const NEW = "Owner-new-password1!";
const SECRET = "synthetic-ownership-challenge-secret";
let verification: string[];
let magic: string[];
let resets: string[];
let userId: string;
const sender: EmailSender = {
  async sendVerification(_to, raw) { verification.push(raw); },
  async sendMagicLink(_to, raw) { magic.push(raw); },
  async sendPasswordReset(_to, raw) { resets.push(raw); },
  async sendWelcome() {},
};

function store(): RateStore {
  const entries = new Map<string, number>();
  return {
    async incr(key) { const n = (entries.get(key) ?? 0) + 1; entries.set(key, n); return n; },
    async pexpire() { return 1; }, async pttl() { return 60_000; }, async del() { return 1; },
  };
}

function login(password = OLD) {
  return loginWithPassword(db, { email: ADDRESS, password }, { store: store(), challengeSecret: SECRET });
}

async function user() {
  const [row] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  return row!;
}

beforeEach(async () => {
  await sql`TRUNCATE users RESTART IDENTITY CASCADE`;
  verification = []; magic = []; resets = [];
  const result = await registerUser(db, { email: ADDRESS, password: OLD, captchaToken: "synthetic" }, {
    captcha: { verify: async () => true }, email: sender,
  });
  if (!result.ok || !result.createdUserId) throw new Error("Synthetic registration failed");
  userId = result.createdUserId;
});

afterAll(async () => { await sql.end(); });

describe("first independent mailbox ownership", () => {
  test("registration session requires the original active, unverified credential", async () => {
    expect(await createRegistrationSession(db, userId, "Wrong-password1!")).toBeNull();
    const session = await createRegistrationSession(db, userId, OLD);
    expect(session).not.toBeNull();
    await verifyEmail(db, verification[0]!);
    expect(await validateSession(db, session!.token)).toBeNull();
    expect(await createRegistrationSession(db, userId, OLD)).toBeNull();
    await requestPasswordReset(db, ADDRESS, { email: sender });
    await resetPassword(db, resets[0]!, NEW);
    expect(await createRegistrationSession(db, userId, NEW)).toBeNull();
    expect(await db.select().from(schema.userSessions)).toHaveLength(0);
  });

  for (const method of ["magic", "verification"] as const) {
    test(`${method} clears the preregistered password and every prior session`, async () => {
      const first = await createSession(db, userId);
      const second = await createSession(db, userId);
      if (method === "magic") {
        await requestMagicLink(db, ADDRESS, { email: sender });
        const result = await consumeMagicLink(db, magic[0]!);
        expect(result.status).toBe("ok");
        if (result.status === "ok") expect((await validateSession(db, result.session.token))!.userId).toBe(userId);
      } else {
        const result = await verifyEmail(db, verification[0]!);
        expect(result.status).toBe("verified");
        if (result.status === "verified") expect(result.passwordSetupRequired).toBe(true);
      }
      expect((await user()).emailVerifiedAt).not.toBeNull();
      expect((await user()).passwordHash).toBeNull();
      expect(await validateSession(db, first.token)).toBeNull();
      expect(await validateSession(db, second.token)).toBeNull();
      expect((await login()).status).toBe("invalid");
      await requestPasswordReset(db, ADDRESS, { email: sender });
      expect((await resetPassword(db, resets[0]!, NEW)).status).toBe("ok");
      expect((await login(NEW)).status).toBe("ok");
      expect((await login()).status).toBe("invalid");
    });
  }

  test("a reset used as first proof cannot be undone by older mailbox tokens", async () => {
    await requestMagicLink(db, ADDRESS, { email: sender });
    await requestPasswordReset(db, ADDRESS, { email: sender });
    expect((await resetPassword(db, resets[0]!, NEW)).status).toBe("ok");
    expect((await user()).emailVerifiedAt).not.toBeNull();
    expect((await verifyEmail(db, verification[0]!)).status).toBe("consumed");
    expect((await consumeMagicLink(db, magic[0]!)).status).toBe("consumed");
    expect((await resetPassword(db, resets[0]!, OLD)).status).toBe("consumed");
    expect(await verifyPassword((await user()).passwordHash!, NEW)).toBe(true);
  });

  test("later magic-link login preserves a mailbox owner's established password", async () => {
    await requestPasswordReset(db, ADDRESS, { email: sender });
    await resetPassword(db, resets[0]!, NEW);
    const before = (await user()).passwordHash;
    await requestMagicLink(db, ADDRESS, { email: sender });
    expect((await consumeMagicLink(db, magic[0]!)).status).toBe("ok");
    expect((await user()).passwordHash).toBe(before);
    expect((await login(NEW)).status).toBe("ok");
  });

  test("invalid, expired and inactive-user proofs do not change credentials or sessions", async () => {
    const session = await createSession(db, userId);
    const before = await user();
    expect((await verifyEmail(db, "invalid")).status).toBe("invalid");
    const [token] = await db.select().from(schema.emailVerificationTokens);
    expect((await verifyEmail(db, verification[0]!, new Date(token!.expiresAt.getTime() + 1))).status).toBe("expired");
    expect(await user()).toEqual(before);
    expect(await validateSession(db, session.token)).not.toBeNull();
    await db.update(schema.users).set({ status: "suspended" }).where(eq(schema.users.id, userId));
    expect((await verifyEmail(db, verification[0]!)).status).toBe("invalid");
    expect((await user()).passwordHash).toBe(before.passwordHash);
    expect((await user()).emailVerifiedAt).toBeNull();
  });

  test("replaying a magic token concurrently issues only one fresh session", async () => {
    await requestMagicLink(db, ADDRESS, { email: sender });
    const results = await Promise.all([consumeMagicLink(db, magic[0]!), consumeMagicLink(db, magic[0]!)]);
    expect(results.map((r) => r.status).sort()).toEqual(["consumed", "ok"]);
    expect(await db.select().from(schema.userSessions)).toHaveLength(1);
    expect((await user()).passwordHash).toBeNull();
  });

  test("verification and magic-link proof serialize their first-ownership transition", async () => {
    const old = await createSession(db, userId);
    await requestMagicLink(db, ADDRESS, { email: sender });
    const results = await Promise.all([verifyEmail(db, verification[0]!), consumeMagicLink(db, magic[0]!)]);
    expect(results.filter((r) => r.status === "consumed")).toHaveLength(1);
    expect(results.filter((r) => r.status === "verified" || r.status === "ok")).toHaveLength(1);
    expect((await user()).passwordHash).toBeNull();
    expect(await validateSession(db, old.token)).toBeNull();
    expect((await login()).status).toBe("invalid");
  });

  test("password verification already in flight cannot issue a session after mailbox proof", async () => {
    let entered!: () => void;
    let resume!: () => void;
    const ready = new Promise<void>((resolve) => { entered = resolve; });
    const release = new Promise<void>((resolve) => { resume = resolve; });
    const delayed = new Proxy(db, {
      get(target, key, receiver) {
        if (key === "transaction") return async (...args: Parameters<typeof db.transaction>) => {
          entered(); await release; return target.transaction(...args);
        };
        const value = Reflect.get(target, key, receiver);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    const pending = loginWithPassword(delayed, { email: ADDRESS, password: OLD }, { store: store(), challengeSecret: SECRET });
    await ready;
    try { expect((await verifyEmail(db, verification[0]!)).status).toBe("verified"); }
    finally { resume(); }
    expect((await pending).status).toBe("invalid");
    expect(await db.select().from(schema.userSessions)).toHaveLength(0);
  });

  test("a password session issued before mailbox proof is revoked by the transition", async () => {
    const result = await login();
    expect(result.status).toBe("ok");
    await verifyEmail(db, verification[0]!);
    if (result.status === "ok") expect(await validateSession(db, result.session.token)).toBeNull();
  });

  test("a pending password MFA challenge cannot survive a credential replacement", async () => {
    await requestPasswordReset(db, ADDRESS, { email: sender });
    await resetPassword(db, resets[0]!, NEW);
    const now = new Date();
    const setup = await setupTotp(db, userId, ADDRESS);
    await confirmTotp(db, userId, generateTOTP(setup.secret, now), now);
    const rateStore = store();
    const result = await loginWithPassword(db, { email: ADDRESS, password: NEW }, {
      now, store: rateStore, challengeSecret: SECRET,
    });
    if (result.status !== "needs_2fa") throw new Error("Expected password MFA challenge");
    const challenge = verifyTwoFactorChallenge(result.challenge, SECRET, now)!;
    expect(challenge.credentialBinding).toHaveLength(64);
    expect(Buffer.from(result.challenge.split(".")[0]!, "base64url").toString()).not.toContain((await user()).passwordHash!);
    await requestPasswordReset(db, ADDRESS, { email: sender });
    await resetPassword(db, resets[1]!, "Another-owner-password1!");
    const completed = await complete2faLogin(db, result.challenge, generateTOTP(setup.secret, now), {}, {
      now, store: rateStore, challengeSecret: SECRET,
    });
    expect(completed.status).toBe("invalid");
    expect(await db.select().from(schema.userSessions)).toHaveLength(0);
  });
});
