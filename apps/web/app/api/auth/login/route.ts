import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { loginWithPassword } from "@qr/auth";
import { getRateStore, requestContext } from "@/lib/auth/deps.ts";
import { setSessionCookie } from "@/lib/auth/cookie.ts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  if (!body.email || !body.password) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  const ctx = requestContext(req);
  const r = await loginWithPassword(
    getDb(),
    { email: body.email, password: body.password, ctx },
    { store: getRateStore() },
  );

  switch (r.status) {
    case "ok":
      await setSessionCookie(r.session.token, r.session.expiresAt);
      return NextResponse.json({ status: "ok" });
    case "needs_2fa":
      // userId trả về để bước /login/2fa dùng (client giữ tạm).
      return NextResponse.json({ status: "needs_2fa", userId: r.userId });
    case "rate_limited":
      return NextResponse.json(
        { status: "rate_limited", retryAfterMs: r.retryAfterMs },
        { status: 429 },
      );
    default:
      return NextResponse.json({ status: "invalid" }, { status: 401 });
  }
}
