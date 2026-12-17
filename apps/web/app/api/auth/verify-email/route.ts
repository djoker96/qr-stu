import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { createSession, SessionPolicyError, verifyEmail } from "@qr/auth";
import { ensurePersonalWorkspace } from "@qr/workspace";
import { readAuthBody, authString } from "@/lib/auth/input";
import { getCurrentUser } from "@/lib/auth-guard";
import { acceptSession, requireSecondFactor } from "@/lib/auth/complete";
import { requestContext } from "@/lib/auth/deps";
import { clearSessionCookie } from "@/lib/auth/cookie";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const body = await readAuthBody(req);
  if (!authString(body?.token, 256)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const current = await getCurrentUser();
  const result = await getDb().transaction(async (tx) => {
    const result = await verifyEmail(tx, body.token as string);
    if (result.status === "verified") await ensurePersonalWorkspace(tx, result.userId);
    return result;
  });
  if (result.status !== "verified") {
    return NextResponse.json({ status: result.status, authenticated: false }, { status: 400 });
  }
  const verified = { status: result.status, passwordSetupRequired: result.passwordSetupRequired };
  // Continue only the same-account browser. A verification link must not switch
  // a different/no-session browser into the token's account automatically.
  if (current?.id !== result.userId) return NextResponse.json({ ...verified, authenticated: false });
  await clearSessionCookie();
  try {
    const session = await createSession(getDb(), result.userId, requestContext(req));
    await acceptSession(session);
    return NextResponse.json({ ...verified, authenticated: true });
  } catch (error) {
    if (await requireSecondFactor(error, "email_verification")) {
      return NextResponse.json({ ...verified, authenticated: false, needsSecondFactor: true });
    }
    if (error instanceof SessionPolicyError) {
      return NextResponse.json({ status: "invalid", authenticated: false }, { status: 400 });
    }
    throw error;
  }
}
