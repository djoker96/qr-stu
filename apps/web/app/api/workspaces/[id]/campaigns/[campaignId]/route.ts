import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { getCampaign, updateCampaign, deleteCampaign } from "@qr/qr-core";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string; campaignId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id, campaignId } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { await requireMembership(user.id, id, "qr:read"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const db = getDb();
  const campaign = await getCampaign(db, campaignId, id);
  if (!campaign) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ campaign });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const { id, campaignId } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { await requireMembership(user.id, id, "qr:write"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const body = await req.json().catch(() => ({}));
  const { name, description, status, startDate, endDate } = body as {
    name?: string;
    description?: string;
    status?: "draft" | "active" | "ended";
    startDate?: string | null;
    endDate?: string | null;
  };

  const db = getDb();
  try {
    const campaign = await updateCampaign(db, campaignId, id, {
      ...(name !== undefined && { name: name.trim() }),
      ...(description !== undefined && { description: description.trim() || undefined }),
      ...(status !== undefined && { status }),
      ...(startDate !== undefined && { startDate: startDate ? new Date(startDate) : null }),
      ...(endDate !== undefined && { endDate: endDate ? new Date(endDate) : null }),
    });
    return NextResponse.json({ campaign });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("not found")) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (msg.includes("after startDate")) return NextResponse.json({ error: "invalid_dates" }, { status: 400 });
    throw e;
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id, campaignId } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { await requireMembership(user.id, id, "qr:write"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const db = getDb();
  const existing = await getCampaign(db, campaignId, id);
  if (!existing) return NextResponse.json({ error: "not_found" }, { status: 404 });

  await deleteCampaign(db, campaignId, id);
  return NextResponse.json({ ok: true });
}
