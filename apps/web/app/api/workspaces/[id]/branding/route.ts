import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { getWorkspaceBranding, updateBranding } from "@qr/qr-core";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { featureGate } from "@/lib/plan-guard.ts";

export const runtime = "nodejs";

/**
 * GET /api/workspaces/:id/branding — get brand config
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  try { await requireMembership(user.id, id, "workspace:rename"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const db = getDb();
  const brand = await getWorkspaceBranding(db, id);
  return NextResponse.json(brand ?? {});
}

/**
 * PATCH /api/workspaces/:id/branding — update brand config
 * Body: { brandColor?: string, brandColors?: string[], logoUrl?: string | null, whiteLabelEnabled?: boolean }
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  try { await requireMembership(user.id, id, "workspace:rename"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const body = (await req.json().catch(() => ({}))) as {
    brandColor?: string;
    brandColors?: string[];
    logoUrl?: string | null;
    whiteLabelEnabled?: boolean;
  };

  const denied = await featureGate(id, "white_label");
  if (denied) return denied;

  const db = getDb();
  const brand = await updateBranding(db, id, body);
  recordAudit(db, { workspaceId: id, actorUserId: user.id, action: "branding:update", targetType: "workspace", targetId: id, metadata: { updates: Object.keys(body) } }).catch(() => {});
  return NextResponse.json(brand);
}
