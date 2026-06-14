import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { setStatus } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache, qrErrorStatus } from "@/lib/qr/deps.ts";

export const runtime = "nodejs";

const VALID = ["draft", "active", "paused", "expired", "archived"] as const;
type Status = (typeof VALID)[number];

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string; qrId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, qrId } = await params;
  const body = (await req.json().catch(() => ({}))) as { status?: string };
  if (!body.status || !VALID.includes(body.status as Status)) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  try {
    await requireMembership(user.id, id, "qr:write");
    await setStatus(getDb(), getQrCache(), id, qrId, body.status as Status);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const m = qrErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
