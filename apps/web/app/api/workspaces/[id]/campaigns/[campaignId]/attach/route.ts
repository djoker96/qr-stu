import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { attachQrToCampaign, detachQrFromCampaign } from "@qr/qr-core";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string; campaignId: string }> };

// POST { qrIds: string[], action: "attach" | "detach" }
export async function POST(req: Request, { params }: Ctx) {
  const { id, campaignId } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { await requireMembership(user.id, id, "qr:write"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const body = await req.json().catch(() => ({})) as { qrIds?: string[]; action?: string };
  const { qrIds, action } = body;

  if (!Array.isArray(qrIds) || qrIds.length === 0) {
    return NextResponse.json({ error: "qrIds required" }, { status: 400 });
  }
  if (action !== "attach" && action !== "detach") {
    return NextResponse.json({ error: "action must be attach or detach" }, { status: 400 });
  }

  const db = getDb();
  try {
    if (action === "attach") {
      await attachQrToCampaign(db, campaignId, id, qrIds);
    } else {
      await detachQrFromCampaign(db, campaignId, id, qrIds);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("not found")) return NextResponse.json({ error: "not_found" }, { status: 404 });
    throw e;
  }
}
