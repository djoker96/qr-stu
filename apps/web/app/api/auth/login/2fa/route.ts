import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { complete2faLogin } from "@qr/auth";
import { getAuthSecret, getRateStore, requestContext } from "@/lib/auth/deps.ts";
import { setSessionCookie } from "@/lib/auth/cookie.ts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { challenge?: string; code?: string };
  if (!body.challenge || !body.code) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  const ctx = requestContext(req);
  const r = await complete2faLogin(
    getDb(),
    body.challenge,
    body.code,
    { ctx },
    { store: getRateStore(), challengeSecret: getAuthSecret() },
  );

  if (r.status === "ok") {
    await setSessionCookie(r.session.token, r.session.expiresAt);
    return NextResponse.json({ status: "ok" });
  }
  if (r.status === "rate_limited") {
    return NextResponse.json({ status: "rate_limited", retryAfterMs: r.retryAfterMs }, { status: 429 });
  }
  return NextResponse.json({ status: "invalid" }, { status: 401 });
}
