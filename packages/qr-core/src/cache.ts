import { and, eq, count } from "drizzle-orm";
import { schema, type Db, type RuleCondition } from "@qr/db";
import { listRules, rulesToCached } from "./redirect-rule.ts";

type QrRow = typeof schema.qrCodes.$inferSelect;

// Payload đẩy vào KV edge. SUPERSET của CachedQr (apps/redirect/src/cache.ts):
// base field (qrId/destination/status/fallback) edge hiện dùng; field mở rộng
// (startsAt/expiresAt/scanLimit/passwordHash/passwordSalt) để 8F kiểm tra thời hạn, lượt quét và mật khẩu.
export interface CachedQrPayload {
  qrId: string;
  workspaceId?: string;
  destination: string;
  status: "active" | "paused" | "expired" | "archived" | "draft" | "taken_down";
  fallback?: string;
  startsAt?: string; // ISO
  expiresAt?: string; // ISO
  scanLimit?: number;
  scanCount?: number;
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
  qr: QrRow & { scanCount?: number },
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
  if (qr.startsAt) payload.startsAt = qr.startsAt.toISOString();
  if (qr.expiresAt) payload.expiresAt = qr.expiresAt.toISOString();
  if (qr.scanLimit != null) payload.scanLimit = qr.scanLimit;
  if (qr.scanCount != null) payload.scanCount = qr.scanCount;
  if (qr.passwordHash && qr.passwordSalt) {
    payload.passwordHash = qr.passwordHash;
    payload.passwordSalt = qr.passwordSalt;
  }
  if (rules && rules.length > 0) payload.rules = rules;
  return payload;
}

// Every editor cache refresh shares the QR lock with moderation until publication finishes.
export async function refreshQrCache(db: Db, cache: CacheSync, workspaceId: string, qrId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [qr] = await tx.select().from(schema.qrCodes)
      .where(and(eq(schema.qrCodes.id, qrId), eq(schema.qrCodes.workspaceId, workspaceId)))
      .for("update");
    if (!qr?.slug) return;
    const [destination] = await tx.select({ url: schema.qrDestinations.url }).from(schema.qrDestinations)
      .where(and(eq(schema.qrDestinations.qrId, qrId), eq(schema.qrDestinations.isCurrent, true)))
      .limit(1);
    const [scans] = await tx.select({ count: count() }).from(schema.qrScanEvents)
      .where(and(eq(schema.qrScanEvents.qrId, qrId), eq(schema.qrScanEvents.isBot, false)));
    const rules = rulesToCached(await listRules(tx as unknown as Db, workspaceId, qrId));
    await cache.put(qr.slug, buildCachePayload({ ...qr, scanCount: scans?.count ?? 0 }, destination?.url ?? "", rules));
  });
}

// No-op cache (dev/test fallback). Prod: impl gọi CF KV REST (8F deploy concern).
export class NoopCacheSync implements CacheSync {
  async put(): Promise<void> {}
  async invalidate(): Promise<void> {}
}

export class CloudflareKvCacheSync implements CacheSync {
  constructor(
    private readonly accountId: string,
    private readonly namespaceId: string,
    private readonly apiToken: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async put(slug: string, qr: CachedQrPayload): Promise<void> {
    await this.request("PUT", slug, JSON.stringify(qr));
  }

  async invalidate(slug: string): Promise<void> {
    await this.request("DELETE", slug);
  }

  private async request(method: "PUT" | "DELETE", slug: string, body?: string): Promise<void> {
    const response = await this.fetcher(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(this.accountId)}/storage/kv/namespaces/${encodeURIComponent(this.namespaceId)}/values/${encodeURIComponent(slug)}`,
      {
        method,
        headers: {
          authorization: `Bearer ${this.apiToken}`,
          ...(body ? { "content-type": "application/json" } : {}),
        },
        body,
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) {
      throw new Error(`Cloudflare KV request failed (${response.status})`);
    }
  }
}

export function createCacheSyncFromEnv(
  env: Record<string, string | undefined> = process.env,
  fetcher: typeof fetch = fetch,
): CacheSync {
  const accountId = env.CLOUDFLARE_ACCOUNT_ID;
  const namespaceId = env.CLOUDFLARE_KV_NAMESPACE_ID;
  const apiToken = env.CLOUDFLARE_API_TOKEN;
  if (accountId && namespaceId && apiToken) {
    return new CloudflareKvCacheSync(accountId, namespaceId, apiToken, fetcher);
  }
  if (env.NODE_ENV === "production" || accountId || namespaceId || apiToken) {
    throw new Error("Cloudflare KV cache credentials are incomplete");
  }
  return new NoopCacheSync();
}
