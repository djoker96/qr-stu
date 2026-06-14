import { eq, and, inArray } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { setStatus } from "./destination.ts";
import type { CacheSync } from "./cache.ts";

export interface BulkResult {
  affected: number;
  skipped: number; // id không thuộc workspace
}

// Lấy các QR thuộc đúng workspace (lọc id ngoài ws → skipped).
async function scopedQrs(db: Db, workspaceId: string, ids: string[]) {
  if (ids.length === 0) return [];
  return db
    .select()
    .from(schema.qrCodes)
    .where(and(eq(schema.qrCodes.workspaceId, workspaceId), inArray(schema.qrCodes.id, ids)));
}

// Delete: dynamic non-draft → archive (link đã in còn sống dạng 410); static/draft → hard-delete.
export async function bulkDelete(
  db: Db,
  cache: CacheSync,
  workspaceId: string,
  ids: string[],
): Promise<BulkResult> {
  const qrs = await scopedQrs(db, workspaceId, ids);
  let affected = 0;
  for (const qr of qrs) {
    if (qr.type === "dynamic" && qr.status !== "draft") {
      await setStatus(db, cache, workspaceId, qr.id, "archived");
    } else {
      await db.delete(schema.qrCodes).where(eq(schema.qrCodes.id, qr.id));
      if (qr.slug) await cache.invalidate(qr.slug);
    }
    affected++;
  }
  return { affected, skipped: ids.length - qrs.length };
}

export async function bulkTag(
  db: Db,
  workspaceId: string,
  ids: string[],
  tags: string[],
): Promise<BulkResult> {
  const qrs = await scopedQrs(db, workspaceId, ids);
  for (const qr of qrs) {
    const merged = Array.from(new Set([...(qr.tags ?? []), ...tags]));
    await db
      .update(schema.qrCodes)
      .set({ tags: merged, updatedAt: new Date() })
      .where(eq(schema.qrCodes.id, qr.id));
  }
  return { affected: qrs.length, skipped: ids.length - qrs.length };
}

export async function bulkPause(
  db: Db,
  cache: CacheSync,
  workspaceId: string,
  ids: string[],
): Promise<BulkResult> {
  const qrs = await scopedQrs(db, workspaceId, ids);
  let affected = 0;
  for (const qr of qrs) {
    if (qr.type === "dynamic") {
      await setStatus(db, cache, workspaceId, qr.id, "paused");
      affected++;
    }
  }
  return { affected, skipped: ids.length - qrs.length };
}

export async function bulkArchive(
  db: Db,
  cache: CacheSync,
  workspaceId: string,
  ids: string[],
): Promise<BulkResult> {
  const qrs = await scopedQrs(db, workspaceId, ids);
  for (const qr of qrs) {
    await setStatus(db, cache, workspaceId, qr.id, "archived");
  }
  return { affected: qrs.length, skipped: ids.length - qrs.length };
}
