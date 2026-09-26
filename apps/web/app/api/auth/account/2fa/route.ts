import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { setupTotp, confirmTotp, disableTotp, TwoFactorAlreadyEnabledError, checkRateLimit, rateLimitKey, TWOFA_MAX_ATTEMPTS, TWOFA_WINDOW_MS } from "@qr/auth";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { getRateStore } from "@/lib/auth/deps.ts";
import { readAuthBody, authString } from "@/lib/auth/input";

export const runtime = "nodejs";

// Bắt đầu setup: trả secret + otpauthUrl + backup codes (hiển thị 1 lần).
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.emailVerifiedAt) return NextResponse.json({ error: "verification_required" }, { status: 403 });
  try {
    const setup = await setupTotp(getDb(), user.id, user.email);
    return NextResponse.json(setup);
  } catch (e) {
    if (e instanceof TwoFactorAlreadyEnabledError) {
      return NextResponse.json({ error: e.message }, { status: 409 });
    }
    throw e;
  }
}

// Xác nhận bằng mã đầu → enable.
export async function PUT(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.emailVerifiedAt) return NextResponse.json({ error: "verification_required" }, { status: 403 });
  const body = await readAuthBody(req);
  if (!authString(body?.code, 32)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const ok = await confirmTotp(getDb(), user.id, body.code);
  if (!ok) return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await readAuthBody(req);
  if (!authString(body?.code, 32)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const limit = await checkRateLimit(getRateStore(), rateLimitKey("2fa", user.id), {
    max: TWOFA_MAX_ATTEMPTS, windowMs: TWOFA_WINDOW_MS,
  });
  if (!limit.allowed) return NextResponse.json({ error: "rate_limited", retryAfterMs: limit.retryAfterMs }, { status: 429 });
  if (!await disableTotp(getDb(), user.id, body.code)) {
    return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
