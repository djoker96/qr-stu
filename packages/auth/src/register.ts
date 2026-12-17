import { eq, and, isNull } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { hashPassword, verifyPassword } from "./password.ts";
import { isPasswordValid } from "./password-policy.ts";
import { generateToken, hashToken, checkToken } from "./tokens.ts";
import { createSession, invalidateAllSessions, type CreatedSession, type SessionContext } from "./session.ts";
import { establishEmailOwnership } from "./email-ownership.ts";
import type { CaptchaVerifier } from "./turnstile.ts";
import type { EmailSender } from "./email.ts";

export const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
export interface RegisterInput {
  email: string;
  password: string;
  captchaToken: string;
  remoteIp?: string | null;
}
export interface RegisterDeps {
  captcha: CaptchaVerifier;
  email: EmailSender;
  now?: Date;
}
export type RegisterResult =
  | { ok: true; createdUserId: string | null; verificationEmailSent: boolean }
  | { ok: false; reason: "captcha" | "weak_password" };

export async function registerUser(db: Db, input: RegisterInput, deps: RegisterDeps): Promise<RegisterResult> {
  if (!(await deps.captcha.verify(input.captchaToken, input.remoteIp))) return { ok: false, reason: "captcha" };
  if (!isPasswordValid(input.password)) return { ok: false, reason: "weak_password" };
  const now = deps.now ?? new Date();
  const email = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);
  const created = await db.transaction(async (tx) => {
    const [user] = await tx.insert(schema.users).values({ email, passwordHash })
      .onConflictDoNothing().returning({ id: schema.users.id });
    if (!user) return null; // Never replace an existing account's password.
    const token = generateToken(32);
    await tx.insert(schema.emailVerificationTokens).values({
      userId: user.id, tokenHash: token.hash, expiresAt: new Date(now.getTime() + EMAIL_VERIFY_TTL_MS),
    });
    return { userId: user.id, raw: token.raw };
  });
  if (!created) return { ok: true, createdUserId: null, verificationEmailSent: false };
  try {
    await deps.email.sendVerification(email, created.raw);
    return { ok: true, createdUserId: created.userId, verificationEmailSent: true };
  } catch {
    return { ok: true, createdUserId: created.userId, verificationEmailSent: false };
  }
}

// Email delivery can outlive the account's first mailbox proof. Recheck the
// registration credential and unverified state under the ownership lock before
// issuing its session; a later proof revokes any session issued before it.
export async function createRegistrationSession(
  db: Db, userId: string, password: string, ctx: SessionContext = {},
): Promise<CreatedSession | null> {
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, userId)).for("update");
    if (!user || user.status !== "active" || user.emailVerifiedAt || !user.passwordHash) return null;
    if (!(await verifyPassword(user.passwordHash, password))) return null;
    return createSession(tx, userId, ctx);
  });
}

export async function resendVerification(db: Db, email: string, deps: { email: EmailSender; now?: Date }): Promise<{ ok: true }> {
  const now = deps.now ?? new Date();
  const normalized = email.trim().toLowerCase();
  const raw = await db.transaction(async (tx) => {
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.email, normalized)).for("update");
    if (!user || user.status !== "active" || user.emailVerifiedAt) return null;
    const token = generateToken(32);
    await tx.update(schema.emailVerificationTokens).set({ consumedAt: now })
      .where(and(eq(schema.emailVerificationTokens.userId, user.id), isNull(schema.emailVerificationTokens.consumedAt)));
    await tx.insert(schema.emailVerificationTokens).values({
      userId: user.id, tokenHash: token.hash, expiresAt: new Date(now.getTime() + EMAIL_VERIFY_TTL_MS),
    });
    return token.raw;
  });
  if (raw) await deps.email.sendVerification(normalized, raw);
  return { ok: true };
}

export type VerifyEmailResult =
  | { status: "verified"; userId: string; firstVerification: boolean; passwordSetupRequired: boolean }
  | { status: "invalid" | "expired" | "consumed" };
export async function verifyEmail(
  db: Db,
  rawToken: string,
  now = new Date(),
): Promise<VerifyEmailResult> {
  const hash = hashToken(rawToken);
  const [token] = await db.select().from(schema.emailVerificationTokens).where(eq(schema.emailVerificationTokens.tokenHash, hash)).limit(1);
  if (!token) return { status: "invalid" };
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, token.userId)).for("update");
    if (!user || user.status !== "active") return { status: "invalid" };
    const [row] = await tx.select().from(schema.emailVerificationTokens).where(eq(schema.emailVerificationTokens.id, token.id));
    const status = checkToken(row ?? null, rawToken, now);
    if (status !== "valid") return { status };
    await tx.update(schema.emailVerificationTokens).set({ consumedAt: now }).where(eq(schema.emailVerificationTokens.id, token.id));
    const ownership = await establishEmailOwnership(tx, user, now);
    if (!ownership.firstVerification) await invalidateAllSessions(tx, user.id);
    return { status: "verified", userId: user.id, ...ownership };
  });
}
