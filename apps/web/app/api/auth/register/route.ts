import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { createRegistrationSession, registerUser } from "@qr/auth";
import { getCaptcha, getEmailSender, requestContext } from "@/lib/auth/deps";
import { acceptSession } from "@/lib/auth/complete";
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
    const ctx = requestContext(req);
    const result = await registerUser(getDb(), {
      email, password: body.password, captchaToken: body.captchaToken, remoteIp: ctx.ipAddress,
    }, { captcha: getCaptcha(), email: getEmailSender() });
    if (!result.ok) return NextResponse.json({ error: result.reason }, { status: 400 });
    const session = result.createdUserId
      ? await createRegistrationSession(getDb(), result.createdUserId, body.password, ctx)
      : null;
    if (session) await acceptSession(session, "email");
    if (result.createdUserId) {
      if (!result.verificationEmailSent) console.error("Verification email delivery failed for a new account");
    }
    return NextResponse.json({
      ok: true,
      next: session ? safeReturnTo(body.next) : "/login",
    });
  } catch { return authUnavailable(); }
}
