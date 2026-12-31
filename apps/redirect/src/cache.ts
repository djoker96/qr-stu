// KV cache: slug -> CachedQr. Hot path KV-only; miss -> warm từ origin API nội bộ.
// Daily salt cho visitor_hash lưu KV `salt:YYYYMMDD` (docs/04_decisions §2).

import type { RuleCondition } from "@qr/qr-core/route-matching";

export interface CachedRule {
  conditions: RuleCondition;
  destination: string;
}

export interface CachedQr {
  qrId: string;
  workspaceId?: string;
  destination: string;
  status: "active" | "paused" | "expired" | "archived" | "draft" | "taken_down";
  fallback?: string;
  startsAt?: string;
  expiresAt?: string;
  scanLimit?: number;
  scanCount?: number;
  passwordHash?: string;
  passwordSalt?: string;
  rules?: CachedRule[];
}

// KvLike: decouple khỏi KVNamespace để test bằng fake (in-memory).
export interface KvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface CacheEnv {
  QR_CACHE: KvLike;
  ORIGIN_BASE_URL: string;
  INTERNAL_SECRET: string;
  fetcher?: typeof fetch; // inject để test; default global fetch
}

const QR_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 ngày backstop; invalidate chủ động khi edit
const SALT_TTL_SECONDS = 60 * 60 * 24 * 2; // giữ 2 ngày phòng lệch timezone

export async function getCachedQr(env: CacheEnv, slug: string): Promise<CachedQr | null> {
  const raw = await env.QR_CACHE.get(slug);
  if (raw) {
    try {
      return JSON.parse(raw) as CachedQr;
    } catch {
      await env.QR_CACHE.delete(slug);
    }
  }
  const warmed = await warmFromOrigin(env, slug);
  // For a limited link the first successful scan publishes the incremented
  // count. Avoid writing the same KV key twice in that request.
  if (warmed && (warmed.scanLimit === undefined || (warmed.scanCount ?? 0) >= warmed.scanLimit)) {
    await putQr(env, slug, warmed);
  }
  return warmed;
}

export async function putQr(env: CacheEnv, slug: string, qr: CachedQr): Promise<void> {
  await env.QR_CACHE.put(slug, JSON.stringify(qr), { expirationTtl: QR_TTL_SECONDS });
}

export async function invalidate(env: CacheEnv, slug: string): Promise<void> {
  await env.QR_CACHE.delete(slug);
}

async function warmFromOrigin(env: CacheEnv, slug: string): Promise<CachedQr | null> {
  const f = env.fetcher ?? fetch;
  const res = await f(`${env.ORIGIN_BASE_URL}/api/internal/qr/${encodeURIComponent(slug)}`, {
    headers: { "x-internal-secret": env.INTERNAL_SECRET },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`origin warm failed: ${res.status}`);
  return (await res.json()) as CachedQr;
}

// Daily salt: đọc KV, sinh nếu chưa có. ymd = YYYYMMDD (UTC).
export async function getDailySalt(env: CacheEnv, ymd: string): Promise<string> {
  const key = `salt:${ymd}`;
  const existing = await env.QR_CACHE.get(key);
  if (existing) return existing;
  const salt = `${ymd}-${crypto.randomUUID()}`;
  await env.QR_CACHE.put(key, salt, { expirationTtl: SALT_TTL_SECONDS });
  return salt;
}
