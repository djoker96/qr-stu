import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { loginWithPassword } from "@qr/auth";
import { getAuthSecret, getRateStore, requestContext } from "@/lib/auth/deps.ts";
import { setSessionCookie } from "@/lib/auth/cookie.ts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  if (!body.email || !body.password) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }

  const ctx = requestContext(req);
  const r = await loginWithPassword(
    getDb(),
    { email: body.email, password: body.password, ctx },
    { store: getRateStore(), challengeSecret: getAuthSecret() },
  );

  if (r.status === "ok") {
    await setSessionCookie(r.session.token, r.session.expiresAt);
    return NextResponse.json({ status: "ok" });
  }
  if (r.status === "needs_2fa") {
    return NextResponse.json({ status: "needs_2fa", challenge: r.challenge });
  }
  if (r.status === "rate_limited") {
    return NextResponse.json({ status: "rate_limited", retryAfterMs: r.retryAfterMs }, { status: 429 });
  }
  return NextResponse.json({ status: "invalid", attemptsRemaining: r.attemptsRemaining }, { status: 401 });
}
