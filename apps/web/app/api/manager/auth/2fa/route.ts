import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { complete2faLogin } from "@qr/auth";
import { getAuthSecret, getRateStore, requestContext } from "@/lib/auth/deps";
import { readAuthBody, authString } from "@/lib/auth/input";
import { setManagerCookie } from "@/lib/auth/manager-cookie";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await readAuthBody(req);
  if (!authString(body?.challenge, 2048) || !authString(body?.code, 32)) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  const result = await complete2faLogin(getDb(), body.challenge, body.code, {
    ctx: { ...requestContext(req), scope: "manager" },
  }, { store: getRateStore(), challengeSecret: getAuthSecret() });
  if (result.status === "ok") {
    await setManagerCookie(result.session.token, result.session.expiresAt);
    return NextResponse.json({ status: "ok" });
  }
  if (result.status === "rate_limited") return NextResponse.json(result, { status: 429 });
  return NextResponse.json({ status: "invalid" }, { status: 401 });
}
