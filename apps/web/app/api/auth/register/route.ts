import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { registerUser } from "@qr/auth";
import { getCaptcha, getEmailSender, requestContext } from "@/lib/auth/deps.ts";
import { safeReturnTo } from "@/lib/auth/return-to";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
    captchaToken?: string;
    next?: string;
  };
  if (!body.email || !body.password || !body.captchaToken) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  const { ipAddress } = requestContext(req);
  const r = await registerUser(
    getDb(),
    { email: body.email, password: body.password, captchaToken: body.captchaToken, remoteIp: ipAddress },
    { captcha: getCaptcha(), email: getEmailSender() },
  );
  if (!r.ok) return NextResponse.json({ error: r.reason }, { status: 400 });
  // generic ok (chống enumeration)
  return NextResponse.json({ ok: true, next: safeReturnTo(body.next) });
}
