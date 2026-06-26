import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { getJob } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

/**
 * GET /api/workspaces/:id/bulk/:jobId
 *
 * Poll job status for progress UI.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string; jobId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id, jobId } = await params;
  try {
    await requireMembership(user.id, id, "qr:read");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const db = getDb();
  const job = await getJob(db, id, jobId);
  if (!job) {
    return NextResponse.json({ error: "job not found" }, { status: 404 });
  }

  return NextResponse.json({ job });
}
