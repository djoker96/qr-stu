import { eq, and } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { assertQrCapacity, getQr, QrNotFoundError } from "./qr.ts";
import { refreshQrCache, type CacheSync } from "./cache.ts";
import { ContentValidationError, encodeContent, isHostedContentType } from "./content.ts";

type QrStatus = (typeof schema.qrCodes.$inferSelect)["status"];

export class QrTakenDownError extends Error {
  constructor() {
    super("QrTakenDownError");
    this.name = "QrTakenDownError";
  }
}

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

  await refreshQrCache(db, cache, workspaceId, qrId);
}

// Đổi status (pause/resume/expire/archive) + đẩy KV (redirect 410/fallback theo status).
export async function setStatus(
  db: Db,
  cache: CacheSync,
  workspaceId: string,
  qrId: string,
  status: QrStatus,
): Promise<void> {
  await db.transaction(async (tx) => {
    // Keep the status check, mutation and cache publication serialized with moderation.
    const [qr] = await tx.select().from(schema.qrCodes)
      .where(and(eq(schema.qrCodes.id, qrId), eq(schema.qrCodes.workspaceId, workspaceId)))
      .for("update");
    if (!qr) throw new QrNotFoundError(qrId);
    if (qr.status === "taken_down" && status !== "taken_down") throw new QrTakenDownError();
    if (qr.status === "archived" && status !== "archived" && status !== "taken_down") {
      await assertQrCapacity(tx, workspaceId);
    }
    const archivedAt = status === "archived" ? new Date() : qr.archivedAt;
    await tx.update(schema.qrCodes)
      .set({ status, archivedAt, updatedAt: new Date() })
      .where(eq(schema.qrCodes.id, qrId));

    await refreshQrCache(tx as unknown as Db, cache, workspaceId, qrId);
  });
}
