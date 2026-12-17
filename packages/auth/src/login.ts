import { eq } from "drizzle-orm";
import { createHmac } from "node:crypto";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { hashPassword, verifyPassword } from "./password.ts";
import { createSession, SessionPolicyError, type CreatedSession, type SessionContext } from "./session.ts";
import { verifyUserTotp } from "./totp.ts";
import { checkRateLimit, rateLimitKey, type RateStore } from "./ratelimit.ts";
import {
  createTwoFactorChallenge,
  verifyTwoFactorChallenge,
} from "./two-factor-challenge.ts";

export const LOGIN_MAX_ATTEMPTS = 5; // per email
export const LOGIN_IP_MAX_ATTEMPTS = 30; // per IP (NAT-friendly, vẫn chặn flood)
export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15'
export const TWOFA_MAX_ATTEMPTS = 5;
export const TWOFA_WINDOW_MS = 15 * 60 * 1000;

// Dummy hash để verify-thời-gian-đều khi user không tồn tại (chống enumeration qua timing).
let DUMMY_HASH: string | null = null;
async function dummyHash(): Promise<string> {
  if (!DUMMY_HASH) DUMMY_HASH = await hashPassword("dummy-timing-equalizer");
  return DUMMY_HASH;
}

function passwordBinding(passwordHash: string, secret: string): string {
  return createHmac("sha256", secret).update("password-credential\0").update(passwordHash).digest("hex");
}

export interface LoginInput {
  email: string;
  password: string;
  ctx?: SessionContext;
}

export interface LoginDeps {
  store: RateStore;
  challengeSecret: string;
  now?: Date;
}

export type LoginResult =
  | { status: "ok"; session: CreatedSession }
  | { status: "needs_2fa"; challenge: string }
  | { status: "invalid"; attemptsRemaining: number }
  | { status: "rate_limited"; retryAfterMs: number };

async function recordLogin(
  db: Db,
  userId: string,
  success: boolean,
  method: string,
  ctx?: SessionContext,
) {
  await db.insert(schema.loginHistory).values({
    userId,
    success,
    method,
    ipAddress: ctx?.ipAddress ?? null,
    userAgent: ctx?.userAgent ?? null,
  });
}

export async function loginWithPassword(
  db: Db,
  input: LoginInput,
  deps: LoginDeps,
): Promise<LoginResult> {
  const now = deps.now ?? new Date();
  const email = input.email.trim().toLowerCase();
  const key = rateLimitKey("login", email);

  const rl = await checkRateLimit(deps.store, key, {
    max: LOGIN_MAX_ATTEMPTS,
    windowMs: LOGIN_WINDOW_MS,
  });
  if (!rl.allowed) {
    return { status: "rate_limited", retryAfterMs: rl.retryAfterMs };
  }

  // IP-based limit (chống distributed brute-force / dò nhiều email từ 1 IP).
  const ip = input.ctx?.ipAddress;
  if (ip) {
    const rlIp = await checkRateLimit(deps.store, rateLimitKey("login:ip", ip), {
      max: LOGIN_IP_MAX_ATTEMPTS,
      windowMs: LOGIN_WINDOW_MS,
    });
    if (!rlIp.allowed) {
      return { status: "rate_limited", retryAfterMs: rlIp.retryAfterMs };
    }
  }

  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  // Không tồn tại / không có pass / không active → verify dummy để đều thời gian, trả invalid đồng nhất.
  if (!user || !user.passwordHash || user.status !== "active") {
    await verifyPassword(await dummyHash(), input.password);
    return { status: "invalid", attemptsRemaining: rl.remaining };
  }

  const ok = await verifyPassword(user.passwordHash, input.password);
  if (!ok) {
    await recordLogin(db, user.id, false, "password", input.ctx);
    return { status: "invalid", attemptsRemaining: rl.remaining };
  }

  try {
    const result = await db.transaction(async (tx): Promise<LoginResult> => {
      const [current] = await tx.select().from(schema.users).where(eq(schema.users.id, user.id)).for("update");
      // Serialize the last credential decision with mailbox proof/password changes.
      if (!current || current.status !== "active" || !current.passwordHash || current.passwordHash !== user.passwordHash) {
        return { status: "invalid", attemptsRemaining: rl.remaining };
      }
      if (input.ctx?.scope === "manager" && (!current.isAdmin || !current.emailVerifiedAt || !current.twoFactorEnabled)) {
        return { status: "invalid", attemptsRemaining: rl.remaining };
      }
      if (current.twoFactorEnabled) {
        return {
          status: "needs_2fa",
          challenge: createTwoFactorChallenge(current.id, deps.challengeSecret, now, "password", input.ctx?.scope ?? "app",
            passwordBinding(current.passwordHash, deps.challengeSecret)),
        };
      }
      return { status: "ok", session: await createSession(tx, current.id, input.ctx ?? {}, now) };
    });
    if (result.status === "ok") await recordLogin(db, user.id, true, "password", input.ctx);
    return result;
  } catch (error) {
    if (error instanceof SessionPolicyError) return { status: "invalid", attemptsRemaining: 0 };
    throw error;
  }
}

// Bước 2 khi needs_2fa: verify TOTP / backup → cấp session.
export async function complete2faLogin(
  db: Db,
  challenge: string,
  code: string,
  input: { ctx?: SessionContext } = {},
  deps: { now?: Date; store: RateStore; challengeSecret: string },
): Promise<LoginResult> {
  const now = deps.now ?? new Date();
  const verifiedChallenge = verifyTwoFactorChallenge(challenge, deps.challengeSecret, now);
  if (!verifiedChallenge) return { status: "invalid", attemptsRemaining: 0 };
  if ((verifiedChallenge.scope ?? "app") !== (input.ctx?.scope ?? "app")) return { status: "invalid", attemptsRemaining: 0 };
  const { userId, nonce, expiresAt, method } = verifiedChallenge;
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!user || user.status !== "active" || !user.twoFactorEnabled ||
    (input.ctx?.scope === "manager" && (!user.isAdmin || !user.emailVerifiedAt))) {
    return { status: "invalid", attemptsRemaining: 0 };
  }
  if (method === "password" && (!user.passwordHash ||
    verifiedChallenge.credentialBinding !== passwordBinding(user.passwordHash, deps.challengeSecret))) {
    return { status: "invalid", attemptsRemaining: 0 };
  }

  // Rate-limit số lần thử mã 2FA (chống brute-force 6-digit sau khi pass đúng).
  const rl = await checkRateLimit(deps.store, rateLimitKey("2fa", userId), {
    max: TWOFA_MAX_ATTEMPTS,
    windowMs: TWOFA_WINDOW_MS,
  });
  if (!rl.allowed) return { status: "rate_limited", retryAfterMs: rl.retryAfterMs };

  const ok = await verifyUserTotp(db, userId, code, now);
  if (!ok) {
    await recordLogin(db, userId, false, `${method}+2fa`, input.ctx);
    return { status: "invalid", attemptsRemaining: 0 };
  }

  const useCount = await deps.store.incr(rateLimitKey("2fa:challenge", nonce));
  if (useCount === 1) {
    await deps.store.pexpire(
      rateLimitKey("2fa:challenge", nonce),
      Math.max(1, expiresAt - now.getTime()),
    );
  } else {
    return { status: "invalid", attemptsRemaining: 0 };
  }

  let session: CreatedSession;
  try {
    const created = await db.transaction(async (tx) => {
      const [current] = await tx.select().from(schema.users).where(eq(schema.users.id, userId)).for("update");
      if (!current || (method === "password" && (!current.passwordHash ||
        verifiedChallenge.credentialBinding !== passwordBinding(current.passwordHash, deps.challengeSecret)))) return null;
      return createSession(tx, userId, input.ctx ?? {}, now, true);
    });
    if (!created) return { status: "invalid", attemptsRemaining: 0 };
    session = created;
  } catch (error) {
    if (error instanceof SessionPolicyError) return { status: "invalid", attemptsRemaining: 0 };
    throw error;
  }
  await recordLogin(db, userId, true, `${method}+2fa`, input.ctx);
  return { status: "ok", session };
}
