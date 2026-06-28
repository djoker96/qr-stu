import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { revokeApiKey } from "@qr/qr-core";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { apiKeyErrorStatus } from "@/lib/api-key/deps.ts";

export const runtime = "nodejs";

/**
 * DELETE /api/workspaces/:id/api-keys/:keyId
 *
 * Revoke an API key.
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string; keyId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id, keyId } = await params;
  try {
    await requireMembership(user.id, id, "apikey:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const db = getDb();
    const key = await revokeApiKey(db, id, keyId);
    // Audit
    recordAudit(db, { workspaceId: id, actorUserId: user.id, action: "apikey:revoke", targetType: "api_key", targetId: keyId }).catch(() => {});
    return NextResponse.json({ key });
  } catch (e) {
    const m = apiKeyErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
