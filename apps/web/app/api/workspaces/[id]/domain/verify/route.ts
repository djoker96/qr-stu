import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { verifyDomain } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { domainErrorStatus } from "../errors.ts";

export const runtime = "nodejs";

/**
 * POST /api/workspaces/:id/domain/verify
 *
 * Trigger DNS TXT record verification for the custom domain.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  try { await requireMembership(user.id, id, "workspace:rename"); } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  try {
    const db = getDb();
    const status = await verifyDomain(db, id);
    return NextResponse.json(status);
  } catch (e) { const m = domainErrorStatus(e); if (m) return NextResponse.json({ error: m.error }, { status: m.status }); throw e; }
}
