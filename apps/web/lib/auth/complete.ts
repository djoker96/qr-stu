import { cookies } from "next/headers";
import { getDb } from "@qr/db";
import { ANALYTICS_CONSENT, ANALYTICS_SIGNUP } from "@/lib/ga4";
import { createTwoFactorChallenge, SessionPolicyError, validateSession, type CreatedSession } from "@qr/auth";
import { ensurePersonalWorkspace } from "@qr/workspace";
import { setSessionCookie } from "./cookie";
import { getAuthSecret } from "./deps";

export const PENDING_2FA_COOKIE = "qr_login_challenge";
export const authCookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };
export async function acceptSession(session: CreatedSession, signup?: "email" | "google" | "sso"): Promise<void> {
  const valid = await validateSession(getDb(), session.token);
  if (!valid) throw new SessionPolicyError("invalid", "");
  await ensurePersonalWorkspace(getDb(), valid.userId);
  const jar = await cookies();
  jar.delete(PENDING_2FA_COOKIE);
  await setSessionCookie(session.token, valid.expiresAt);
  if (signup && jar.get(ANALYTICS_CONSENT)?.value === "granted") {
    jar.set(ANALYTICS_SIGNUP, signup, { ...authCookieOptions, httpOnly: false, maxAge: 120 });
  }
}
export async function requireSecondFactor(error: unknown, method: string): Promise<boolean> {
  if (!(error instanceof SessionPolicyError) || error.status !== "needs_2fa") return false;
  (await cookies()).set(PENDING_2FA_COOKIE, createTwoFactorChallenge(error.userId, getAuthSecret(), new Date(), method), {
    ...authCookieOptions, maxAge: 300,
  });
  return true;
}
