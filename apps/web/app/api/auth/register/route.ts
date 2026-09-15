import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { registerUser } from "@qr/auth";
import { getCaptcha, getEmailSender, requestContext } from "@/lib/auth/deps";
import { safeReturnTo } from "@/lib/auth/return-to";
import { readAuthBody, authEmail, authString } from "@/lib/auth/input";
import { limitAuthEmail, authUnavailable } from "@/lib/auth/mail";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const body = await readAuthBody(req);
  const email = authEmail(body?.email);
  if (!email || !authString(body?.password, 128) || !authString(body?.captchaToken, 2048)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    const limited = await limitAuthEmail(req, email);
    if (limited) return limited;
    const result = await registerUser(getDb(), {
      email, password: body.password, captchaToken: body.captchaToken, remoteIp: requestContext(req).ipAddress,
    }, { captcha: getCaptcha(), email: getEmailSender() });
    if (!result.ok) return NextResponse.json({ error: result.reason }, { status: 400 });
    return NextResponse.json({ ok: true, next: safeReturnTo(body.next) });
  } catch { return authUnavailable(); }
}
