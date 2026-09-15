import { eq, and, inArray } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { setStatus } from "./destination.ts";
import type { CacheSync } from "./cache.ts";

export interface BulkResult {
  affected: number;
  skipped: number; // id không thuộc workspace
}

export class BulkTargetNotFoundError extends Error {
  constructor(target: "folder" | "campaign") {
    super(`${target} not found`);
    this.name = "BulkTargetNotFoundError";
  }
}

// Lấy các QR thuộc đúng workspace (lọc id ngoài ws → skipped).
async function scopedQrs(db: Db, workspaceId: string, ids: string[]) {
  if (ids.length === 0) return [];
  return db
    .select()
    .from(schema.qrCodes)
    .where(and(eq(schema.qrCodes.workspaceId, workspaceId), inArray(schema.qrCodes.id, ids)));
}

// Delete is permanent. Archiving is a separate explicit action.
export async function bulkDelete(
  db: Db,
  cache: CacheSync,
  workspaceId: string,
  ids: string[],
): Promise<BulkResult> {
  const qrs = await scopedQrs(db, workspaceId, ids);
  for (const qr of qrs) {
    await db.delete(schema.qrCodes).where(eq(schema.qrCodes.id, qr.id));
    if (qr.slug) await cache.invalidate(qr.slug);
  }
  return { affected: qrs.length, skipped: ids.length - qrs.length };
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

export async function bulkMoveToFolder(
  db: Db,
  workspaceId: string,
  ids: string[],
  folderId: string,
): Promise<BulkResult> {
  const folder = await db.query.folders.findFirst({
    where: and(eq(schema.folders.id, folderId), eq(schema.folders.workspaceId, workspaceId)),
  });
  if (!folder) throw new BulkTargetNotFoundError("folder");

  const qrs = await scopedQrs(db, workspaceId, ids);
  if (qrs.length > 0) {
    await db
      .update(schema.qrCodes)
      .set({ folderId, updatedAt: new Date() })
      .where(inArray(schema.qrCodes.id, qrs.map((qr) => qr.id)));
  }
  return { affected: qrs.length, skipped: ids.length - qrs.length };
}

export async function bulkAssignToCampaign(
  db: Db,
  workspaceId: string,
  ids: string[],
  campaignId: string,
): Promise<BulkResult> {
  const campaign = await db.query.campaigns.findFirst({
    where: and(eq(schema.campaigns.id, campaignId), eq(schema.campaigns.workspaceId, workspaceId)),
  });
  if (!campaign) throw new BulkTargetNotFoundError("campaign");

  const qrs = await scopedQrs(db, workspaceId, ids);
  if (qrs.length > 0) {
    await db
      .update(schema.qrCodes)
      .set({ campaignId, updatedAt: new Date() })
      .where(inArray(schema.qrCodes.id, qrs.map((qr) => qr.id)));
  }
  return { affected: qrs.length, skipped: ids.length - qrs.length };
}
