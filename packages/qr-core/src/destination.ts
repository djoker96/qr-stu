import { eq, and, count } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { getQr, QrNotFoundError } from "./qr.ts";
import { buildCachePayload, type CacheSync } from "./cache.ts";
import { ContentValidationError, encodeContent, isHostedContentType } from "./content.ts";

type QrStatus = (typeof schema.qrCodes.$inferSelect)["status"];

export async function currentDestination(db: Db, qrId: string): Promise<string> {
  const [d] = await db
    .select({ url: schema.qrDestinations.url })
    .from(schema.qrDestinations)
    .where(and(eq(schema.qrDestinations.qrId, qrId), eq(schema.qrDestinations.isCurrent, true)))
    .limit(1);
  return d?.url ?? "";
}

// Đổi destination Dynamic QR: giữ history (isCurrent) + ghi đè KV ngay → quét sau trỏ link mới.
export async function updateDestination(
  db: Db,
  cache: CacheSync,
  workspaceId: string,
  qrId: string,
  newUrl: string,
): Promise<void> {
  const qr = await getQr(db, workspaceId, qrId);
  if (qr.type !== "dynamic" || !qr.slug) throw new QrNotFoundError(qrId);
  const existingDestination = await currentDestination(db, qrId);
  if (qr.contentType && isHostedContentType(qr.contentType)) {
    try {
      if (new URL(existingDestination).pathname === `/p/${qrId}`) {
        throw new ContentValidationError("không thể ghi đè trang đích tích hợp");
      }
    } catch (error) {
      if (error instanceof ContentValidationError) throw error;
    }
  }
  const destination = encodeContent("url", { url: newUrl });

  await db.transaction(async (tx) => {
    await tx
      .update(schema.qrDestinations)
      .set({ isCurrent: false })
      .where(and(eq(schema.qrDestinations.qrId, qrId), eq(schema.qrDestinations.isCurrent, true)));
    await tx.insert(schema.qrDestinations).values({ qrId, url: destination, isCurrent: true });
    await tx
      .update(schema.qrCodes)
      .set({ content: { url: destination }, updatedAt: new Date() })
      .where(eq(schema.qrCodes.id, qrId));
  });

  await cache.put(qr.slug, buildCachePayload(
    { ...qr, content: { url: destination }, scanCount: await currentScanCount(db, qrId) },
    destination,
  ));
}

// Đổi status (pause/resume/expire/archive) + đẩy KV (redirect 410/fallback theo status).
export async function setStatus(
  db: Db,
  cache: CacheSync,
  workspaceId: string,
  qrId: string,
  status: QrStatus,
): Promise<void> {
  const qr = await getQr(db, workspaceId, qrId);
  const archivedAt = status === "archived" ? new Date() : qr.archivedAt;
  await db
    .update(schema.qrCodes)
    .set({ status, archivedAt, updatedAt: new Date() })
    .where(and(eq(schema.qrCodes.id, qrId), eq(schema.qrCodes.workspaceId, workspaceId)));

  if (qr.slug) {
    const dest = await currentDestination(db, qrId);
    await cache.put(qr.slug, buildCachePayload(
      { ...qr, status, archivedAt, scanCount: await currentScanCount(db, qrId) },
      dest,
    ));
  }
}

async function currentScanCount(db: Db, qrId: string): Promise<number> {
  const [row] = await db
    .select({ count: count() })
    .from(schema.qrScanEvents)
    .where(and(
      eq(schema.qrScanEvents.qrId, qrId),
      eq(schema.qrScanEvents.isBot, false),
    ));
  return row?.count ?? 0;
}
