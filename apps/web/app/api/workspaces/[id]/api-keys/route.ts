import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { createApiKey, listApiKeys } from "@qr/qr-core";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { apiKeyErrorStatus } from "@/lib/api-key/deps.ts";
import { featureGate } from "@/lib/plan-guard.ts";

export const runtime = "nodejs";

/**
 * GET /api/workspaces/:id/api-keys
 *
 * List all non-revoked API keys for the workspace.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  try {
    await requireMembership(user.id, id, "apikey:read");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const db = getDb();
    const keys = await listApiKeys(db, id);
    return NextResponse.json({ keys });
  } catch (e) {
    const m = apiKeyErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

/**
 * POST /api/workspaces/:id/api-keys
 *
 * Create a new API key.
 * Body: { name: string, live?: boolean }
 *
 * Returns the key record + rawKey (shown only once).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  try {
    await requireMembership(user.id, id, "apikey:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const denied = await featureGate(id, "integrations");
  if (denied) return denied;

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    live?: boolean;
  };

  if (!body.name || typeof body.name !== "string" || body.name.trim().length === 0) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  try {
    const db = getDb();
    const key = await createApiKey(db, id, body.name.trim(), body.live !== false);
    // Audit
    recordAudit(db, { workspaceId: id, actorUserId: user.id, action: "apikey:create", targetType: "api_key", targetId: key.id, metadata: { name: body.name.trim() } }).catch(() => {});
    return NextResponse.json({ key }, { status: 201 });
  } catch (e) {
    const m = apiKeyErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
