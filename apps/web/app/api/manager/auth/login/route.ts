import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { loginWithPassword } from "@qr/auth";
import { getAuthSecret, getRateStore, requestContext } from "@/lib/auth/deps";
import { readAuthBody, authString, authEmail } from "@/lib/auth/input";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await readAuthBody(req);
  const email = authEmail(body?.email);
  if (!email || !authString(body?.password, 1024)) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  const result = await loginWithPassword(getDb(), {
    email, password: body.password, ctx: { ...requestContext(req), scope: "manager" },
  }, { store: getRateStore(), challengeSecret: getAuthSecret() });
  if (result.status === "needs_2fa") return NextResponse.json({ status: result.status, challenge: result.challenge });
  if (result.status === "rate_limited") return NextResponse.json(result, { status: 429 });
  return NextResponse.json({ status: "invalid" }, { status: 401 });
}
