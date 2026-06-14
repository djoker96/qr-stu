import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { consumeMagicLink } from "@qr/auth";
import { requestContext } from "@/lib/auth/deps.ts";
import { setSessionCookie } from "@/lib/auth/cookie.ts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { token?: string };
  if (!body.token) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const ctx = requestContext(req);
  const r = await consumeMagicLink(getDb(), body.token, ctx);
  if (r.status === "ok") {
    await setSessionCookie(r.session.token, r.session.expiresAt);
    return NextResponse.json({ status: "ok" });
  }
  return NextResponse.json({ status: r.status }, { status: 400 });
}
