import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { complete2faLogin } from "@qr/auth";
import { getAuthSecret, getRateStore, requestContext } from "@/lib/auth/deps.ts";
import { cookies } from "next/headers";
import { acceptSession, PENDING_2FA_COOKIE } from "@/lib/auth/complete";
import { readAuthBody, authString } from "@/lib/auth/input";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await readAuthBody(req);
  const challenge = body?.challenge ?? (await cookies()).get(PENDING_2FA_COOKIE)?.value;
  if (!authString(challenge, 2048) || !authString(body?.code, 32)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const ctx = requestContext(req);
  const r = await complete2faLogin(
    getDb(),
    challenge,
    body.code,
    { ctx },
    { store: getRateStore(), challengeSecret: getAuthSecret() },
  );

  if (r.status === "ok") {
    await acceptSession(r.session);
    return NextResponse.json({ status: "ok" });
  }
  if (r.status === "rate_limited") {
    return NextResponse.json({ status: "rate_limited", retryAfterMs: r.retryAfterMs }, { status: 429 });
  }
  return NextResponse.json({ status: "invalid" }, { status: 401 });
}
