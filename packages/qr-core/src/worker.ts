/**
 * Background worker for the bulk job queue.
 *
 * Polls for pending jobs and processes them asynchronously.
 * Designed to run in a separate process (Bun.spawn, PM2, or systemd).
 *
 * Usage:
 *   bun run packages/qr-core/src/worker.ts
 *
 * Environment:
 *   DATABASE_URL            — PostgreSQL connection string
 *   WORKER_POLL_INTERVAL_MS — poll interval (default 2000ms)
 *   WORKER_CONCURRENCY      — max parallel jobs (default 1)
 */

import { getDb } from "@qr/db";
import { createCacheSyncFromEnv, type CacheSync } from "./cache.ts";
import { pickJob, processJob } from "./job.ts";

const POLL_INTERVAL = parseInt(process.env.WORKER_POLL_INTERVAL_MS ?? "2000", 10);
const CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY ?? "1", 10);

let running = false;

/**
 * Start the worker loop.
 * Processes pending jobs in a loop until stop() is called.
 */
export async function startWorker(): Promise<void> {
  if (running) {
    console.log("[worker] already running");
    return;
  }

  running = true;
  console.log(`[worker] started (poll=${POLL_INTERVAL}ms, concurrency=${CONCURRENCY})`);

  const db = getDb();
  const cache = createCacheSyncFromEnv();

  while (running) {
    try {
      await tick(db, cache);
    } catch (err) {
      console.error("[worker] tick error:", err);
    }

    // Wait for the next poll interval
    await sleep(POLL_INTERVAL);
  }

  console.log("[worker] stopped");
}

/**
 * Stop the worker loop gracefully.
 */
export function stopWorker(): void {
  running = false;
}

/**
 * Single tick: pick and process one job.
 */
async function tick(
  db: ReturnType<typeof getDb>,
  cache: CacheSync,
): Promise<void> {
  const job = await pickJob(db);
  if (!job) return; // no pending jobs

  console.log(`[worker] processing job ${job.id} (type=${job.type}, qrIds=${job.params.qrIds.length})`);

  try {
    const result = await processJob(db, cache, job.id);
    console.log(`[worker] job ${job.id} complete: ${result.status} (${result.processed}/${result.total})`);
  } catch (err) {
    console.error(`[worker] job ${job.id} failed:`, err);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── CLI entry point ────────────────────────────────────────

const isMain = process.argv[1]?.endsWith("worker.ts");
if (isMain) {
  startWorker().catch((err) => {
    console.error("[worker] fatal error:", err);
    process.exit(1);
  });

  // Graceful shutdown
  process.on("SIGINT", () => {
    console.log("[worker] SIGINT received, stopping...");
    stopWorker();
  });
  process.on("SIGTERM", () => {
    console.log("[worker] SIGTERM received, stopping...");
    stopWorker();
  });
}
