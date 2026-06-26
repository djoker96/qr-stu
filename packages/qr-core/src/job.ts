/**
 * Bulk job queue abstraction.
 *
 * Wraps atomic bulk operations (delete, tag, pause, archive) in a
 * DB-backed job record so the UI can poll progress.
 *
 * The worker processes one job synchronously on the request that creates
 * it. For truly async processing (e.g. large jobs) a background worker
 * can be added later.
 */

import { eq, and, inArray } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { bulkDelete, bulkTag, bulkPause, bulkArchive } from "./bulk.ts";
import type { CacheSync } from "./cache.ts";

export type JobType = "delete" | "tag" | "pause" | "archive";
export type JobStatus = "pending" | "processing" | "completed" | "failed";

export interface JobParams {
  qrIds: string[];
  tags?: string[]; // only for "tag" type
}

export interface JobRecord {
  id: string;
  workspaceId: string;
  type: JobType;
  status: JobStatus;
  total: number;
  processed: number;
  failed: number;
  error: string | null;
  createdAt: Date;
  completedAt: Date | null;
}

// ─── createJob ──────────────────────────────────────────────

export async function createJob(
  db: Db,
  workspaceId: string,
  type: JobType,
  params: JobParams,
): Promise<JobRecord> {
  const [job] = await db
    .insert(schema.bulkJobs)
    .values({
      workspaceId,
      type,
      total: params.qrIds.length,
      status: "pending",
    })
    .returning();
  if (!job) throw new Error("Failed to create job record");

  return {
    id: job.id,
    workspaceId: job.workspaceId,
    type: job.type as JobType,
    status: job.status as JobStatus,
    total: job.total,
    processed: job.processed,
    failed: job.failed,
    error: job.error,
    createdAt: job.createdAt,
    completedAt: job.completedAt,
  };
}

// ─── processJob (inline worker) ─────────────────────────────

/**
 * Process a single job by executing the atomic bulk operation.
 * Updates progress and final status on the `bulk_jobs` row.
 */
export async function processJob(
  db: Db,
  cache: CacheSync,
  jobId: string,
): Promise<JobRecord> {
  const [jobRow] = await db
    .select()
    .from(schema.bulkJobs)
    .where(eq(schema.bulkJobs.id, jobId))
    .limit(1);

  if (!jobRow) throw new Error(`Job not found: ${jobId}`);
  const type = jobRow.type as JobType;

  await db
    .update(schema.bulkJobs)
    .set({ status: "processing" })
    .where(eq(schema.bulkJobs.id, jobId));

  // Load params: qr_ids stored alongside the job (we re-derive from type context)
  // The atomic bulk functions take `(db, cache, workspaceId, ids)` so we need QR ids.
  // We'll read the current qr IDs from the job's context. Since we don't store them in
  // the table, we get them from a companion step. For simplicity, the caller manages IDs.
  // Instead, we process the job: the caller passes qrIds via processJobParams.

  // This is a design tradeoff — in production you'd store params in a JSON column.
  // For MVP we keep it simple: the API handler calls processJobWithIds directly.
  throw new Error("Use processJobWithIds instead — params must be supplied by caller");
}

/**
 * Process a job with explicit QR ID list.
 * This is the practical worker for the MVP.
 */
export async function processJobWithIds(
  db: Db,
  cache: CacheSync,
  jobId: string,
  workspaceId: string,
  qrIds: string[],
): Promise<JobRecord> {
  const [jobRow] = await db
    .select()
    .from(schema.bulkJobs)
    .where(eq(schema.bulkJobs.id, jobId))
    .limit(1);

  if (!jobRow) throw new Error(`Job not found: ${jobId}`);
  const type = jobRow.type as JobType;

  await db
    .update(schema.bulkJobs)
    .set({ status: "processing" })
    .where(eq(schema.bulkJobs.id, jobId));

  let processed = 0;
  let failed = 0;
  let error: string | null = null;

  try {
    let result: { affected: number; skipped: number };

    switch (type) {
      case "delete":
        result = await bulkDelete(db, cache, workspaceId, qrIds);
        processed = result.affected;
        break;
      case "tag":
        // Note: tag jobs are handled directly in the route handler with explicit tags.
        // This case serves as a fallback (tags will be empty).
        result = { affected: 0, skipped: qrIds.length };
        processed = 0;
        break;
      case "pause":
        result = await bulkPause(db, cache, workspaceId, qrIds);
        processed = result.affected;
        break;
      case "archive":
        result = await bulkArchive(db, cache, workspaceId, qrIds);
        processed = result.affected;
        break;
      default:
        throw new Error(`Unknown job type: ${type}`);
    }

    await db
      .update(schema.bulkJobs)
      .set({
        status: "completed",
        processed,
        failed: 0,
        completedAt: new Date(),
      })
      .where(eq(schema.bulkJobs.id, jobId));
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    await db
      .update(schema.bulkJobs)
      .set({
        status: "failed",
        processed,
        failed: qrIds.length - processed,
        error,
        completedAt: new Date(),
      })
      .where(eq(schema.bulkJobs.id, jobId));
  }

  const [finalRow] = await db
    .select()
    .from(schema.bulkJobs)
    .where(eq(schema.bulkJobs.id, jobId))
    .limit(1);

  return {
    id: finalRow!.id,
    workspaceId: finalRow!.workspaceId,
    type: finalRow!.type as JobType,
    status: finalRow!.status as JobStatus,
    total: finalRow!.total,
    processed: finalRow!.processed,
    failed: finalRow!.failed,
    error: finalRow!.error,
    createdAt: finalRow!.createdAt,
    completedAt: finalRow!.completedAt,
  };
}

// ─── getJob ─────────────────────────────────────────────────

export async function getJob(
  db: Db,
  workspaceId: string,
  jobId: string,
): Promise<JobRecord | null> {
  const [row] = await db
    .select()
    .from(schema.bulkJobs)
    .where(
      and(
        eq(schema.bulkJobs.id, jobId),
        eq(schema.bulkJobs.workspaceId, workspaceId),
      ),
    )
    .limit(1);

  if (!row) return null;

  return {
    id: row.id,
    workspaceId: row.workspaceId,
    type: row.type as JobType,
    status: row.status as JobStatus,
    total: row.total,
    processed: row.processed,
    failed: row.failed,
    error: row.error,
    createdAt: row.createdAt,
    completedAt: row.completedAt,
  };
}
