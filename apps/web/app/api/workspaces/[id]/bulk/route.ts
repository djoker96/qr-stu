import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { createJob } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

/**
 * POST /api/workspaces/:id/bulk
 *
 * Create a bulk job and return immediately.
 * The background worker picks it up and processes it asynchronously.
 * Client polls GET /api/workspaces/:id/bulk/:jobId for progress.
 *
 * Body: { type: "delete"|"tag"|"pause"|"archive", qrIds: string[], tags?: string[] }
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;

  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    type?: string;
    qrIds?: string[];
    tags?: string[];
  };

  if (!body.type || !Array.isArray(body.qrIds) || body.qrIds.length === 0) {
    return NextResponse.json({ error: "type and qrIds required" }, { status: 400 });
  }

  const validTypes: readonly string[] = ["delete", "tag", "pause", "archive"];
  if (!validTypes.includes(body.type)) {
    return NextResponse.json({ error: `type must be one of: ${validTypes.join(", ")}` }, { status: 400 });
  }

  const db = getDb();
  const type = body.type as "delete" | "tag" | "pause" | "archive";

  // Create job record with params stored in JSONB column
  // The background worker will pick this up and process it
  const job = await createJob(db, id, type, {
    qrIds: body.qrIds,
    tags: body.tags,
  });

  return NextResponse.json({
    job,
    message: "Job created and queued for background processing",
  });
}
