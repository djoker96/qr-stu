import { NextResponse } from "next/server";
import { getDb, schema } from "@qr/db";
import { eq, and } from "drizzle-orm";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { getCampaign } from "@qr/qr-core";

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

  const qrs = await db
    .select()
    .from(schema.qrCodes)
    .where(and(
      eq(schema.qrCodes.campaignId, campaignId),
      eq(schema.qrCodes.workspaceId, id),
    ));

  return NextResponse.json({ qrs });
}
