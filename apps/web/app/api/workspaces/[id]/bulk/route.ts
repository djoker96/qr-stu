import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { createJob, processJobWithIds, bulkTag, getJob } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache } from "@/lib/qr/deps.ts";

export const runtime = "nodejs";

/**
 * POST /api/workspaces/:id/bulk
 *
 * Create and process a bulk job.
 * Body: { type: "delete"|"tag"|"pause"|"archive", qrIds: string[], tags?: string[] }
 *
 * Returns the job record immediately (processed inline for MVP).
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

  const validTypes = ["delete", "tag", "pause", "archive"];
  if (!validTypes.includes(body.type)) {
    return NextResponse.json({ error: `type must be one of: ${validTypes.join(", ")}` }, { status: 400 });
  }

  const db = getDb();
  const cache = getQrCache();
  const type = body.type as "delete" | "tag" | "pause" | "archive";
  const qrIds = body.qrIds;

  // Create job record
  const job = await createJob(db, id, type, { qrIds });

  // For tag jobs, apply tags via bulkTag directly
  if (type === "tag" && body.tags && body.tags.length > 0) {
    try {
      const result = await bulkTag(db, id, qrIds, body.tags);
      // Update job as completed
      await db
        .update(schema.bulkJobs)
        .set({ status: "completed", processed: result.affected, completedAt: new Date() })
        .where(eq(schema.bulkJobs.id, job.id));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await db
        .update(schema.bulkJobs)
        .set({ status: "failed", error: msg, completedAt: new Date() })
        .where(eq(schema.bulkJobs.id, job.id));
    }
  } else {
    // Process inline via the general worker
    await processJobWithIds(db, cache, job.id, id, qrIds);
  }

  const finalJob = await getJob(db, id, job.id);
  return NextResponse.json({ job: finalJob });
}
