import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { loginWithPassword } from "@qr/auth";
import { getAuthSecret, getRateStore, requestContext } from "@/lib/auth/deps.ts";
import { acceptSession } from "@/lib/auth/complete";
import { readAuthBody, authString, authEmail } from "@/lib/auth/input";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await readAuthBody(req);
  const email = authEmail(body?.email);
  if (!email || !authString(body?.password, 1024)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });

  const ctx = requestContext(req);
  const r = await loginWithPassword(
    getDb(),
    { email, password: body.password, ctx },
    { store: getRateStore(), challengeSecret: getAuthSecret() },
  );

  if (r.status === "ok") {
    await acceptSession(r.session);
    return NextResponse.json({ status: "ok" });
  }
  if (r.status === "verification_required") return NextResponse.json({ status: r.status }, { status: 403 });
  if (r.status === "needs_2fa") {
    return NextResponse.json({ status: "needs_2fa", challenge: r.challenge });
  }
  if (r.status === "rate_limited") {
    return NextResponse.json({ status: "rate_limited", retryAfterMs: r.retryAfterMs }, { status: 429 });
  }
  return NextResponse.json({ status: "invalid", attemptsRemaining: r.attemptsRemaining }, { status: 401 });
}
