import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { TIERS, type Tier } from "@qr/billing-core";
import { adminAccessResponse, resolveAdminAccessFromToken } from "@/lib/admin-guard.ts";

export const runtime = "nodejs";

const VALID_TIERS: readonly Tier[] = TIERS;

function tokenFromRequest(req: Request): string | null {
  const cookieHeader = req.headers.get("cookie") ?? "";
  const match = cookieHeader.match(/qr_session=([^;]+)/);
  return match?.[1] ?? null;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const db = getDb();
  const token = tokenFromRequest(req);
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const access = await resolveAdminAccessFromToken(db, token);
  if (!access.ok) return adminAccessResponse(access);

  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { planTier?: string };

  if (!body.planTier || !VALID_TIERS.includes(body.planTier as Tier)) {
    return NextResponse.json({ error: "invalid_tier" }, { status: 400 });
  }

  await db
    .update(schema.subscriptions)
    .set({ planTier: body.planTier as Tier })
    .where(eq(schema.subscriptions.workspaceId, id));

  return NextResponse.json({ ok: true });
}
