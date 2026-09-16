import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { setupTotp, confirmTotp, disableTotp } from "@qr/auth";
import { getCurrentUser } from "@/lib/auth-guard.ts";

export const runtime = "nodejs";

// Bắt đầu setup: trả secret + otpauthUrl + backup codes (hiển thị 1 lần).
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.emailVerifiedAt) return NextResponse.json({ error: "verification_required" }, { status: 403 });
  const setup = await setupTotp(getDb(), user.id, user.email);
  return NextResponse.json(setup);
}

// Xác nhận bằng mã đầu → enable.
export async function PUT(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.emailVerifiedAt) return NextResponse.json({ error: "verification_required" }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { code?: string };
  if (!body.code) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const ok = await confirmTotp(getDb(), user.id, body.code);
  if (!ok) return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  await disableTotp(getDb(), user.id);
  return NextResponse.json({ ok: true });
}
