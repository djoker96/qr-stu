/**
 * Bulk job queue abstraction.
 *
 * Wraps atomic bulk operations (delete, tag, pause, archive) in a
 * DB-backed job record so the UI can poll progress.
 *
 * Jobs are created by the API handler and processed asynchronously
 * by a background worker (see runWorker in worker.ts).
 *
 * The `params` JSONB column stores the QR IDs and optional tags,
 * so the worker can process without additional context.
 */

import { eq, and, inArray, or, isNull, lt } from "drizzle-orm";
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
      params: { qrIds: params.qrIds, tags: params.tags },
    })
    .returning();
  if (!job) throw new Error("Failed to create job record");
  return recordFromRow(job);
}

// ─── pickJob (for async worker) ────────────────────────────

/**
 * Pick the next pending job, oldest first.
 * Returns null if no pending jobs found.
 */
export async function pickJob(db: Db): Promise<{
  id: string;
  workspaceId: string;
  type: JobType;
  params: JobParams;
} | null> {
  const [row] = await db
    .select()
    .from(schema.bulkJobs)
    .where(
      or(
        eq(schema.bulkJobs.status, "pending"),
        and(
          eq(schema.bulkJobs.status, "processing"),
          lt(schema.bulkJobs.createdAt, new Date(Date.now() - 5 * 60 * 1000)), // stale >5m
        ),
      ),
    )
    .orderBy(schema.bulkJobs.createdAt)
    .limit(1);

  if (!row) return null;

  const params = row.params ?? { qrIds: [] };
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    type: row.type as JobType,
    params,
  };
}

// ─── processJob (async worker) ────────────────────────────

/**
 * Process a job, reading params from the `bulk_jobs.params` JSONB column.
 * Used by the background worker.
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
  const params = jobRow.params ?? { qrIds: [] };
  const qrIds = params.qrIds;
  const tags = params.tags;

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
        result = await bulkDelete(db, cache, jobRow.workspaceId, qrIds);
        processed = result.affected;
        break;
      case "tag":
        if (tags && tags.length > 0) {
          result = await bulkTag(db, jobRow.workspaceId, qrIds, tags);
        } else {
          result = { affected: 0, skipped: qrIds.length };
        }
        processed = result.affected;
        break;
      case "pause":
        result = await bulkPause(db, cache, jobRow.workspaceId, qrIds);
        processed = result.affected;
        break;
      case "archive":
        result = await bulkArchive(db, cache, jobRow.workspaceId, qrIds);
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

  return recordFromRow(finalRow!);
}

// ─── Helpers ────────────────────────────────────────────────

function recordFromRow(row: typeof schema.bulkJobs.$inferSelect): JobRecord {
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
  return recordFromRow(row);
}
