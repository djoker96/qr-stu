import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { ContentValidationError, updateDestination } from "@qr/qr-core";
import { isRedirectUrl } from "@qr/qr-core/route-matching";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache, qrErrorStatus } from "@/lib/qr/deps.ts";

export const runtime = "nodejs";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string; qrId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, qrId } = await params;
  const body = (await req.json().catch(() => ({}))) as { url?: string };
  if (!body?.url) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    await requireMembership(user.id, id, "qr:write");
    if (!isRedirectUrl(body.url)) throw new ContentValidationError("URL đích không hợp lệ");
    await updateDestination(getDb(), getQrCache(), id, qrId, body.url);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const m = qrErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
