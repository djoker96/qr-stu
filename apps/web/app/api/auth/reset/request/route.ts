import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { requestPasswordReset } from "@qr/auth";
import { getCaptcha, getEmailSender, requestContext } from "@/lib/auth/deps";
import { readAuthBody, authEmail, authString } from "@/lib/auth/input";
import { limitAuthEmail, authUnavailable } from "@/lib/auth/mail";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const body = await readAuthBody(req);
  const email = authEmail(body?.email);
  if (!email || !authString(body?.captchaToken, 2048)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    const limited = await limitAuthEmail(req, email);
    if (limited) return limited;
    if (!(await getCaptcha().verify(body.captchaToken, requestContext(req).ipAddress))) return NextResponse.json({ error: "captcha" }, { status: 400 });
    await requestPasswordReset(getDb(), email, { email: getEmailSender() });
    return NextResponse.json({ ok: true });
  } catch { return authUnavailable(); }
}
