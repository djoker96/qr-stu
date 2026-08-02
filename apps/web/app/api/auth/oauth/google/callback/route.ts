import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@qr/db";
import { loginWithOAuthGoogle } from "@qr/auth";
import { getGoogleConfig, exchangeGoogleCode } from "@/lib/auth/google.ts";
import { requestContext } from "@/lib/auth/deps.ts";
import { setSessionCookie } from "@/lib/auth/cookie.ts";
import { safeReturnTo } from "@/lib/auth/return-to";

export const runtime = "nodejs";

const STATE_COOKIE = "qr_oauth_state";
const NEXT_COOKIE = "qr_oauth_next";

export async function GET(req: Request) {
  const cfg = getGoogleConfig();
  if (!cfg) return NextResponse.json({ error: "oauth_not_configured" }, { status: 501 });

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  // Verify state (CSRF).
  const jar = await cookies();
  const expected = jar.get(STATE_COOKIE)?.value;
  const next = safeReturnTo(jar.get(NEXT_COOKIE)?.value, "/settings");
  jar.delete(STATE_COOKIE);
  jar.delete(NEXT_COOKIE);
  if (!code || !state || !expected || state !== expected) {
    return NextResponse.json({ error: "invalid_state" }, { status: 400 });
  }

  const profile = await exchangeGoogleCode(cfg, code);
  if (!profile.email || profile.email_verified === false) {
    return NextResponse.json({ error: "email_unverified" }, { status: 400 });
  }

  const ctx = requestContext(req);
  const r = await loginWithOAuthGoogle(
    getDb(),
    { providerUserId: profile.sub, email: profile.email, name: profile.name ?? null },
    ctx,
  );
  await setSessionCookie(r.session.token, r.session.expiresAt);
  return NextResponse.redirect(new URL(next, url.origin));
}
