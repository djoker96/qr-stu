import type { schema } from "@qr/db";
import type { RuleCondition } from "@qr/db";

type QrRow = typeof schema.qrCodes.$inferSelect;

// Payload đẩy vào KV edge. SUPERSET của CachedQr (apps/redirect/src/cache.ts):
// base field (qrId/destination/status/fallback) edge hiện dùng; field mở rộng
// (expiresAt/scanLimit/passwordHash/passwordSalt) để 8F enforce expire/scan-limit/password.
export interface CachedQrPayload {
  qrId: string;
  workspaceId?: string;
  destination: string;
  status: "active" | "paused" | "expired" | "archived" | "draft" | "taken_down";
  fallback?: string;
  expiresAt?: string; // ISO
  scanLimit?: number;
  passwordHash?: string;
  passwordSalt?: string;
  rules?: Array<{
    conditions: RuleCondition;
    destination: string;
  }>;
}

// Cache sync sang edge. Impl thật gọi CF KV REST API; test dùng fake.
export interface CacheSync {
  put(slug: string, qr: CachedQrPayload): Promise<void>;
  invalidate(slug: string): Promise<void>;
}

// Build payload từ qr row + destination hiện hành.
export function buildCachePayload(
  qr: QrRow,
  destination: string,
  rules?: Array<{ conditions: RuleCondition; destination: string }>,
): CachedQrPayload {
  const payload: CachedQrPayload = {
    qrId: qr.id,
    workspaceId: qr.workspaceId,
    destination,
    status: qr.status,
  };
  if (qr.fallbackUrl) payload.fallback = qr.fallbackUrl;
  if (qr.expiresAt) payload.expiresAt = qr.expiresAt.toISOString();
  if (qr.scanLimit != null) payload.scanLimit = qr.scanLimit;
  if (qr.passwordHash && qr.passwordSalt) {
    payload.passwordHash = qr.passwordHash;
    payload.passwordSalt = qr.passwordSalt;
  }
  if (rules && rules.length > 0) payload.rules = rules;
  return payload;
}

// No-op cache (dev/test fallback). Prod: impl gọi CF KV REST (8F deploy concern).
export class NoopCacheSync implements CacheSync {
  async put(): Promise<void> {}
  async invalidate(): Promise<void> {}
}
