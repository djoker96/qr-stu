import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { getCampaignReport } from "@qr/qr-core";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string; campaignId: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { id, campaignId } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { await requireMembership(user.id, id, "qr:read"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");

  const db = getDb();
  try {
    const report = await getCampaignReport(db, campaignId, id, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    });
    return NextResponse.json(report);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("not found")) return NextResponse.json({ error: "not_found" }, { status: 404 });
    throw e;
  }
}
