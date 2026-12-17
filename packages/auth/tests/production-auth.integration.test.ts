import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import { schema } from "@qr/db";
import { ensurePersonalWorkspace } from "../../workspace/src/workspace";
import { registerUser, resendVerification, verifyEmail } from "../src/register";
import { loginWithPassword, complete2faLogin } from "../src/login";
import { createSession, validateSession, SessionPolicyError } from "../src/session";
import { loginWithOAuthGoogle, linkGoogleAccount } from "../src/oauth";
import { hashPassword } from "../src/password";
import { createTwoFactorChallenge } from "../src/two-factor-challenge";
import { setupTotp, confirmTotp, generateTOTP } from "../src/totp";
import { consumeMagicLink, requestMagicLink } from "../src/magic-link";
import { requestPasswordReset, resetPassword } from "../src/reset";
import type { EmailSender } from "../src/email";
import type { RateStore } from "../src/ratelimit";

const url = process.env.TEST_DATABASE_URL;
const sql = postgres(url || "postgres://localhost/unused", { max: 4, onnotice: () => {} });
const db = drizzle(sql, { schema });
const suite = url ? describe : describe.skip;
const password = "Strong-password1!";
const secret = "test-only-challenge-secret-with-32-characters";
const captcha = { verify: async () => true };
let verification: string[] = [], resets: string[] = [], magic: string[] = [];
const sender: EmailSender = {
  sendVerification: async (_to, raw) => { verification.push(raw); },
  sendWelcome: async () => {},
  sendPasswordReset: async (_to, raw) => { resets.push(raw); },
  sendMagicLink: async (_to, raw) => { magic.push(raw); },
};
function store(): RateStore {
  const counts = new Map<string, number>();
  return { incr: async (key) => { const n = (counts.get(key) ?? 0) + 1; counts.set(key, n); return n; }, pexpire: async () => 1, pttl: async () => 60_000, del: async (key) => counts.delete(key) };
}
beforeEach(async () => {
  if (!url) return;
  await sql`TRUNCATE users CASCADE`;
  verification = []; resets = []; magic = [];
});
afterAll(() => sql.end());
async function user(verified = true) {
  const [u] = await db.insert(schema.users).values({ email: "owner@example.com", passwordHash: await hashPassword(password), emailVerifiedAt: verified ? new Date() : null }).returning();
  return u!;
}

suite("production authentication policy", () => {
  test("password login requires ownership but allows verification later", async () => {
    const u = await user(false);
    const deps = { store: store(), challengeSecret: secret };
    expect((await loginWithPassword(db, { email: u.email, password: "wrong" }, deps)).status).toBe("invalid");
    expect((await loginWithPassword(db, { email: u.email, password }, deps)).status).toBe("ok");
    expect(await createSession(db, u.id)).toBeDefined();
  });

  test("delivery failure recovers through resend; old links cannot verify; duplicates do not replace passwords", async () => {
    const registration = await registerUser(db, { email: "owner@example.com", password, captchaToken: "dev" }, {
      captcha, email: { ...sender, sendVerification: async (_to, raw) => { verification.push(raw); throw new Error("delivery down"); } },
    });
    expect(registration.ok && registration.verificationEmailSent).toBe(false);
    await registerUser(db, { email: "OWNER@example.com", password: "Another-password1!", captchaToken: "dev" }, { captcha, email: sender });
    await resendVerification(db, "owner@example.com", { email: sender });
    expect((await verifyEmail(db, verification[0]!)).status).toBe("consumed");
    const result = await verifyEmail(db, verification[1]!);
    expect(result.status).toBe("verified");
    if (result.status !== "verified") throw new Error("verification failed");
    await Promise.all([ensurePersonalWorkspace(db, result.userId), ensurePersonalWorkspace(db, result.userId)]);
    expect(await db.select().from(schema.workspaces)).toHaveLength(1);
    expect((await loginWithPassword(db, { email: "owner@example.com", password }, { store: store(), challengeSecret: secret })).status).toBe("invalid");
    await requestPasswordReset(db, "owner@example.com", { email: sender });
    expect((await resetPassword(db, resets[0]!, "Owner-new-password1!")).status).toBe("ok");
    expect((await loginWithPassword(db, { email: "owner@example.com", password: "Owner-new-password1!" }, { store: store(), challengeSecret: secret })).status).toBe("ok");
    const before = verification.length;
    expect(await resendVerification(db, "owner@example.com", { email: sender })).toEqual({ ok: true });
    expect(await resendVerification(db, "unknown@example.com", { email: sender })).toEqual({ ok: true });
    expect(verification).toHaveLength(before);
  });

  test("concurrent registration and verification are atomic and single-use", async () => {
    await Promise.all([1, 2].map(() => registerUser(db, { email: "owner@example.com", password, captchaToken: "dev" }, { captcha, email: sender })));
    expect(await db.select().from(schema.users)).toHaveLength(1);
    expect(verification).toHaveLength(1);
    const results = await Promise.all([verifyEmail(db, verification[0]!), verifyEmail(db, verification[0]!)]);
    expect(results.map((r) => r.status).sort()).toEqual(["consumed", "verified"]);
  });

  test("Google email collision requires explicit linking to the authenticated session", async () => {
    const u = await user();
    const current = await createSession(db, u.id);
    const profile = { providerUserId: "google-owner", email: u.email };
    await expect(loginWithOAuthGoogle(db, profile)).rejects.toThrow("account_exists");
    await expect(linkGoogleAccount(db, u.id, crypto.randomUUID(), profile)).rejects.toThrow("link_session_expired");
    await expect(linkGoogleAccount(db, u.id, current.sessionId, { ...profile, email: "other@example.com" })).rejects.toThrow("google_email_mismatch");
    await Promise.all([linkGoogleAccount(db, u.id, current.sessionId, profile), linkGoogleAccount(db, u.id, current.sessionId, profile)]);
    expect(await db.select().from(schema.oauthAccounts)).toHaveLength(1);
    expect((await loginWithOAuthGoogle(db, profile)).userId).toBe(u.id);
  });

  test("Google identities cannot be transferred, even with an email matching the new user", async () => {
    const existing = await loginWithOAuthGoogle(db, { providerUserId: "google-fixed", email: "original@example.com" });
    const u = await user();
    const current = await createSession(db, u.id);
    await expect(linkGoogleAccount(db, u.id, current.sessionId, { providerUserId: "google-fixed", email: u.email })).rejects.toThrow("google_already_linked");
    const [account] = await db.select().from(schema.oauthAccounts);
    expect(account?.userId).toBe(existing.userId);
  });

  test("simultaneous first Google logins create only one identity and one workspace", async () => {
    const profile = { providerUserId: "google-new", email: "new@example.com" };
    const results = await Promise.all([loginWithOAuthGoogle(db, profile), loginWithOAuthGoogle(db, profile)]);
    expect(results[0].userId).toBe(results[1].userId);
    await Promise.all(results.map((r) => ensurePersonalWorkspace(db, r.userId)));
    expect(await db.select().from(schema.users)).toHaveLength(1);
    expect(await db.select().from(schema.oauthAccounts)).toHaveLength(1);
    expect(await db.select().from(schema.workspaces)).toHaveLength(1);
  });

  test("Google and magic-link logins honor 2FA; challenges are one-time and record the actual method", async () => {
    const result = await loginWithOAuthGoogle(db, { providerUserId: "google-2fa", email: "twofa@example.com" });
    const now = new Date();
    const setup = await setupTotp(db, result.userId, "twofa@example.com");
    await confirmTotp(db, result.userId, generateTOTP(setup.secret, now), now);
    await expect(loginWithOAuthGoogle(db, { providerUserId: "google-2fa", email: "twofa@example.com" })).rejects.toBeInstanceOf(SessionPolicyError);
    await requestMagicLink(db, "twofa@example.com", { email: sender });
    await expect(consumeMagicLink(db, magic[0]!)).rejects.toThrow("needs_2fa");
    expect((await consumeMagicLink(db, magic[0]!)).status).toBe("consumed");
    const challenge = createTwoFactorChallenge(result.userId, secret, now, "oauth_google");
    const deps = { store: store(), challengeSecret: secret, now };
    expect((await complete2faLogin(db, challenge, generateTOTP(setup.secret, now), {}, deps)).status).toBe("ok");
    expect((await complete2faLogin(db, challenge, generateTOTP(setup.secret, now), {}, deps)).status).toBe("invalid");
    const history = await db.select().from(schema.loginHistory);
    expect(history.some((h) => h.method === "oauth_google+2fa")).toBe(true);
  });

  test("suspension invalidates sessions and blocks Google, password, and reset tokens", async () => {
    const u = await user();
    const current = await createSession(db, u.id);
    await linkGoogleAccount(db, u.id, current.sessionId, { providerUserId: "google-disabled", email: u.email });
    await requestPasswordReset(db, u.email, { email: sender });
    await db.update(schema.users).set({ status: "suspended" }).where(eq(schema.users.id, u.id));
    expect(await validateSession(db, current.token)).toBeNull();
    await expect(loginWithOAuthGoogle(db, { providerUserId: "google-disabled", email: u.email })).rejects.toThrow("invalid");
    expect((await loginWithPassword(db, { email: u.email, password }, { store: store(), challengeSecret: secret })).status).toBe("invalid");
    expect((await resetPassword(db, resets[0]!, "Newpassword1!")).status).toBe("invalid");
  });
});
