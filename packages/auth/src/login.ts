import { eq } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { hashPassword, verifyPassword } from "./password.ts";
import { createSession, type CreatedSession, type SessionContext } from "./session.ts";
import { verifyUserTotp } from "./totp.ts";
import { checkRateLimit, rateLimitKey, type RateStore } from "./ratelimit.ts";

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

export interface LoginInput {
  email: string;
  password: string;
  ctx?: SessionContext;
}

export interface LoginDeps {
  store: RateStore;
  now?: Date;
}

export type LoginResult =
  | { status: "ok"; session: CreatedSession }
  | { status: "needs_2fa"; userId: string }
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

  if (user.twoFactorEnabled) {
    // password đúng nhưng cần mã 2FA — chưa cấp session
    return { status: "needs_2fa", userId: user.id };
  }

  const session = await createSession(db, user.id, input.ctx ?? {}, now);
  await recordLogin(db, user.id, true, "password", input.ctx);
  return { status: "ok", session };
}

// Bước 2 khi needs_2fa: verify TOTP / backup → cấp session.
export async function complete2faLogin(
  db: Db,
  userId: string,
  code: string,
  input: { ctx?: SessionContext } = {},
  deps: { now?: Date; store?: RateStore } = {},
): Promise<LoginResult> {
  const now = deps.now ?? new Date();

  // Rate-limit số lần thử mã 2FA (chống brute-force 6-digit sau khi pass đúng).
  if (deps.store) {
    const rl = await checkRateLimit(deps.store, rateLimitKey("2fa", userId), {
      max: TWOFA_MAX_ATTEMPTS,
      windowMs: TWOFA_WINDOW_MS,
    });
    if (!rl.allowed) return { status: "rate_limited", retryAfterMs: rl.retryAfterMs };
  }

  const ok = await verifyUserTotp(db, userId, code, now);
  if (!ok) {
    await recordLogin(db, userId, false, "password+2fa", input.ctx);
    return { status: "invalid", attemptsRemaining: 0 };
  }
  const session = await createSession(db, userId, input.ctx ?? {}, now);
  await recordLogin(db, userId, true, "password+2fa", input.ctx);
  return { status: "ok", session };
}
