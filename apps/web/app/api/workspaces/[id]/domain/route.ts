import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { setCustomDomain, removeCustomDomain, getDomainStatus } from "@qr/qr-core";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { domainErrorStatus } from "./errors.ts";

export const runtime = "nodejs";

/**
 * GET /api/workspaces/:id/domain — get domain status
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  try { await requireMembership(user.id, id, "workspace:rename"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  try {
    const db = getDb();
    const status = await getDomainStatus(db, id);
    return NextResponse.json(status);
  } catch (e) { const m = domainErrorStatus(e); if (m) return NextResponse.json({ error: m.error }, { status: m.status }); throw e; }
}

/**
 * PUT /api/workspaces/:id/domain — set/change custom domain
 * Body: { domain: string }
 */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  try { await requireMembership(user.id, id, "workspace:rename"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const body = (await req.json().catch(() => ({}))) as { domain?: string };
  if (!body.domain || typeof body.domain !== "string") {
    return NextResponse.json({ error: "domain is required" }, { status: 400 });
  }

  try {
    const db = getDb();
    const status = await setCustomDomain(db, id, body.domain);
    recordAudit(db, { workspaceId: id, actorUserId: user.id, action: "domain:set", targetType: "domain", targetId: body.domain }).catch(() => {});
    return NextResponse.json(status);
  } catch (e) { const m = domainErrorStatus(e); if (m) return NextResponse.json({ error: m.error }, { status: m.status }); throw e; }
}

/**
 * DELETE /api/workspaces/:id/domain — remove custom domain
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  try { await requireMembership(user.id, id, "workspace:rename"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  try {
    const db = getDb();
    await removeCustomDomain(db, id);
    recordAudit(db, { workspaceId: id, actorUserId: user.id, action: "domain:remove", targetType: "domain" }).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (e) { const m = domainErrorStatus(e); if (m) return NextResponse.json({ error: m.error }, { status: m.status }); throw e; }
}
