import { and, eq } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";

// Payload đẩy vào KV cache của redirect edge (khớp CachedQr ở apps/redirect/src/cache.ts).
export interface CachedQrPayload {
  qrId: string;
  destination: string;
  status: "active" | "paused" | "expired" | "archived" | "draft" | "taken_down";
  fallback?: string;
}

// Cache sync sang edge. Impl thật gọi CF KV REST API; test dùng fake.
export interface CacheSync {
  put(slug: string, qr: CachedQrPayload): Promise<void>;
  invalidate(slug: string): Promise<void>;
}

export class QrNotFoundError extends Error {
  constructor(qrId: string) {
    super(`QR không tồn tại: ${qrId}`);
    this.name = "QrNotFoundError";
  }
}

// Đổi destination Dynamic QR + ghi đè KV ngay (docs/04_decisions Q3 redirect).
// Lần quét sau trỏ link mới.
export async function updateQrDestination(
  db: Db,
  cache: CacheSync,
  qrId: string,
  newUrl: string,
): Promise<void> {
  const qr = await db.query.qrCodes.findFirst({ where: eq(schema.qrCodes.id, qrId) });
  if (!qr) throw new QrNotFoundError(qrId);

  // Hạ current cũ, thêm current mới (giữ history).
  await db
    .update(schema.qrDestinations)
    .set({ isCurrent: false })
    .where(and(eq(schema.qrDestinations.qrId, qrId), eq(schema.qrDestinations.isCurrent, true)));
  await db.insert(schema.qrDestinations).values({ qrId, url: newUrl, isCurrent: true });

  await db
    .update(schema.qrCodes)
    .set({ updatedAt: new Date() })
    .where(eq(schema.qrCodes.id, qrId));

  // Ghi đè KV (invalidate ngầm) -> quét sau trỏ link mới.
  if (qr.slug) {
    const design = qr.design as { fallback?: string };
    await cache.put(qr.slug, {
      qrId: qr.id,
      destination: newUrl,
      status: qr.status,
      fallback: design.fallback,
    });
  }
}
