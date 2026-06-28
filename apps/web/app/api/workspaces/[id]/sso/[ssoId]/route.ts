import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { updateSsoProvider, deleteSsoProvider } from "@qr/auth";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { ssoErrorStatus } from "@/lib/sso/deps.ts";

export const runtime = "nodejs";

/**
 * PATCH /api/workspaces/:id/sso/:ssoId — update SSO provider
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; ssoId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id, ssoId } = await params;
  try {
    await requireMembership(user.id, id, "workspace:rename");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    label?: string;
    issuer?: string;
    clientId?: string;
    clientSecret?: string;
    scopes?: string;
    domains?: string[];
    status?: string;
  };

  try {
    const db = getDb();
    const provider = await updateSsoProvider(db, id, ssoId, body);
    recordAudit(db, { workspaceId: id, actorUserId: user.id, action: "sso:update", targetType: "sso", targetId: ssoId }).catch(() => {});
    return NextResponse.json({ provider });
  } catch (e) {
    const m = ssoErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

/**
 * DELETE /api/workspaces/:id/sso/:ssoId — remove SSO provider
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string; ssoId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id, ssoId } = await params;
  try {
    await requireMembership(user.id, id, "workspace:rename");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const db = getDb();
    await deleteSsoProvider(db, id, ssoId);
    recordAudit(db, { workspaceId: id, actorUserId: user.id, action: "sso:delete", targetType: "sso", targetId: ssoId }).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (e) {
    const m = ssoErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
