import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { createAbTest, getCampaign, listAbTests } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string; campaignId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, campaignId } = await params;
  try { await requireMembership(user.id, id, "campaign:write"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }
  const db = getDb();
  if (!await getCampaign(db, campaignId, id)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const tests = await listAbTests(db, campaignId);
  return NextResponse.json({ tests });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string; campaignId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, campaignId } = await params;
  try { await requireMembership(user.id, id, "campaign:write"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  if (!body?.name) return NextResponse.json({ error: "name required" }, { status: 400 });
  const db = getDb();
  if (!await getCampaign(db, campaignId, id)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const test = await createAbTest(db, campaignId, body.name);
  return NextResponse.json({ test }, { status: 201 });
}
