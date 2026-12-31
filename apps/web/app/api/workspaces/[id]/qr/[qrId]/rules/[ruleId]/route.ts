import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import {
  updateRule,
  refreshQrCache,
  deleteRule,
} from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache } from "@/lib/qr/deps.ts";
import { ruleErrorStatus } from "@/lib/redirect-rule/deps.ts";

export const runtime = "nodejs";

/**
 * PATCH /api/workspaces/:id/qr/:qrId/rules/:ruleId
 *
 * Update a redirect rule (conditions, destination, priority, isActive).
 * Rebuilds KV cache so the edge picks up changes.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; qrId: string; ruleId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id, qrId, ruleId } = await params;
  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });

  try {
    const db = getDb();
    const rule = await updateRule(db, id, ruleId, body, qrId);
    await refreshRulesInCache(db, id, qrId);
    return NextResponse.json({ rule });
  } catch (e) {
    const m = ruleErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

/**
 * DELETE /api/workspaces/:id/qr/:qrId/rules/:ruleId
 *
 * Delete a redirect rule.
 * Rebuilds KV cache so the edge stops using it.
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string; qrId: string; ruleId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id, qrId, ruleId } = await params;
  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const db = getDb();
    await deleteRule(db, id, ruleId, qrId);
    await refreshRulesInCache(db, id, qrId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const m = ruleErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

async function refreshRulesInCache(
  db: ReturnType<typeof getDb>,
  workspaceId: string,
  qrId: string,
): Promise<void> {
  try {
    await refreshQrCache(db, getQrCache(), workspaceId, qrId);
  } catch {
    // Cache refresh is best-effort
  }
}
