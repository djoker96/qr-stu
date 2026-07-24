import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { duplicateQr } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache, qrErrorStatus } from "@/lib/qr/deps.ts";

export const runtime = "nodejs";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; qrId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, qrId } = await params;
  try {
    await requireMembership(user.id, id, "qr:write");
    const publicAppUrl = (process.env.PUBLIC_APP_URL || new URL(req.url).origin).replace(/\/$/, "");
    const qr = await duplicateQr(getDb(), getQrCache(), id, qrId, { publicAppUrl });
    return NextResponse.json({ id: qr.id, slug: qr.slug });
  } catch (e) {
    const m = qrErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
