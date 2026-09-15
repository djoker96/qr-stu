// Rate-limit fixed-window qua Redis. Inject store để unit test bằng fake.
// Interface khớp subset ioredis (incr + pexpire + pttl + del).
export interface RateStore {
  incr(key: string): Promise<number>;
  pexpire(key: string, ms: number): Promise<unknown>;
  pttl(key: string): Promise<number>;
  del(key: string): Promise<unknown>;
}

export interface RateLimitOptions {
  max: number; // số lần cho phép trong cửa sổ
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  remaining: number;
  retryAfterMs: number; // >0 khi bị chặn
}

// key gợi ý: `rl:login:{email}` + `rl:login:{ip}` — caller tự build scope.
export async function checkRateLimit(
  store: RateStore,
  key: string,
  opts: RateLimitOptions,
): Promise<RateLimitResult> {
  const count = await store.incr(key);
  if (count === 1) {
    // lần đầu trong cửa sổ → set TTL
    await store.pexpire(key, opts.windowMs);
  }
  const allowed = count <= opts.max;
  let retryAfterMs = 0;
  if (!allowed) {
    const ttl = await store.pttl(key);
    retryAfterMs = ttl > 0 ? ttl : opts.windowMs;
  }
  return {
    allowed,
    count,
    remaining: Math.max(0, opts.max - count),
    retryAfterMs,
  };
}

export function rateLimitKey(scope: string, id: string): string {
  return `rl:${scope}:${id}`;
}

// Hard reset, không phụ thuộc runtime (tiện dev/ops).
export function rateLimitResetKey(scope: string, id: string): string {
  return `reset:rl:${scope}:${id}`;
}

export async function resetRateLimit(store: RateStore, scope: string, id: string): Promise<void> {
  const key = rateLimitKey(scope, id);
  await store.del(key);
}
// Shared across registration, resend, reset and magic-link requests.
export async function checkEmailRateLimit(store: RateStore, email: string, ip: string): Promise<RateLimitResult> {
  for (const [scope, id, max, windowMs] of [
    ["email:ip", ip, 30, 900_000],
    ["email:address", email.trim().toLowerCase(), 5, 900_000],
    ["email:cooldown", email.trim().toLowerCase(), 1, 60_000],
  ] as const) {
    const result = await checkRateLimit(store, rateLimitKey(scope, id), { max, windowMs });
    if (!result.allowed) return result;
  }
  return { allowed: true, count: 1, remaining: 0, retryAfterMs: 0 };
}
