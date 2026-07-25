import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { getCampaignReport } from "@qr/qr-core";
import { planForWorkspace } from "@/lib/plan-guard.ts";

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
  // Gói chỉ cho 7 ngày gần nhất → cắt from lại, không trả dữ liệu ngoài khoảng.
  const { limits } = await planForWorkspace(id);
  const earliest =
    limits.analyticsPeriods === "all" ? null : new Date(Date.now() - 7 * 86400_000);
  const fromDate = from ? new Date(from) : undefined;
  const clampedFrom =
    earliest && (!fromDate || fromDate < earliest) ? earliest : fromDate;

  try {
    const report = await getCampaignReport(db, campaignId, id, {
      from: clampedFrom,
      to: to ? new Date(to) : undefined,
    });
    return NextResponse.json(report);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("not found")) return NextResponse.json({ error: "not_found" }, { status: 404 });
    throw e;
  }
}
