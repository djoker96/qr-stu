import { describe, expect, test } from "bun:test";
import {
  checkRateLimit,
  rateLimitKey,
  type RateStore,
} from "../src/ratelimit.ts";

// Fake Redis: bộ đếm + TTL với clock inject.
class FakeRedis implements RateStore {
  private store = new Map<string, { count: number; expiresAt: number }>();
  constructor(private nowFn: () => number) {}

  private gc(key: string) {
    const e = this.store.get(key);
    if (e && e.expiresAt <= this.nowFn()) this.store.delete(key);
  }
  async incr(key: string): Promise<number> {
    this.gc(key);
    const e = this.store.get(key);
    if (!e) {
      this.store.set(key, { count: 1, expiresAt: Infinity });
      return 1;
    }
    e.count += 1;
    return e.count;
  }
  async pexpire(key: string, ms: number): Promise<unknown> {
    const e = this.store.get(key);
    if (e) e.expiresAt = this.nowFn() + ms;
    return 1;
  }
  async pttl(key: string): Promise<number> {
    this.gc(key);
    const e = this.store.get(key);
    if (!e) return -2;
    return e.expiresAt === Infinity ? -1 : e.expiresAt - this.nowFn();
  }
  async del(key: string): Promise<unknown> {
    this.store.delete(key);
    return 1;
  }
}

describe("ratelimit (fixed window)", () => {
  test("allows up to max, blocks beyond", async () => {
    let now = 0;
    const r = new FakeRedis(() => now);
    const key = rateLimitKey("login", "a@x.vn");
    const opts = { max: 3, windowMs: 60_000 };
    expect((await checkRateLimit(r, key, opts)).allowed).toBe(true); // 1
    expect((await checkRateLimit(r, key, opts)).allowed).toBe(true); // 2
    expect((await checkRateLimit(r, key, opts)).allowed).toBe(true); // 3
    const blocked = await checkRateLimit(r, key, opts); // 4
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });

  test("resets after TTL window", async () => {
    let now = 0;
    const r = new FakeRedis(() => now);
    const key = rateLimitKey("login", "b@x.vn");
    const opts = { max: 2, windowMs: 60_000 };
    await checkRateLimit(r, key, opts);
    await checkRateLimit(r, key, opts);
    expect((await checkRateLimit(r, key, opts)).allowed).toBe(false);
    now += 60_001; // qua cửa sổ
    expect((await checkRateLimit(r, key, opts)).allowed).toBe(true);
  });

  test("separate keys counted independently", async () => {
    let now = 0;
    const r = new FakeRedis(() => now);
    const opts = { max: 1, windowMs: 1000 };
    expect((await checkRateLimit(r, rateLimitKey("login", "x"), opts)).allowed).toBe(true);
    expect((await checkRateLimit(r, rateLimitKey("login", "y"), opts)).allowed).toBe(true);
  });
});

test("email quotas are shared across all sending flows with cooldown and IP limits", async () => {
  const { checkEmailRateLimit } = await import("../src/ratelimit");
  let now = 0;
  const entries = new Map<string, { n: number; expires: number }>();
  const store = {
    async incr(key: string) { let e = entries.get(key); if (!e || e.expires <= now) { e = { n: 0, expires: Infinity }; entries.set(key, e); } return ++e.n; },
    async pexpire(key: string, ms: number) { entries.get(key)!.expires = now + ms; return 1; },
    async pttl(key: string) { return (entries.get(key)?.expires ?? now) - now; },
    async del(key: string) { return entries.delete(key); },
  };
  expect((await checkEmailRateLimit(store, "owner@example.com", "ip")).allowed).toBe(true);
  expect((await checkEmailRateLimit(store, "OWNER@example.com", "ip")).retryAfterMs).toBe(60_000);
  for (let i = 0; i < 3; i++) { now += 60_001; expect((await checkEmailRateLimit(store, "owner@example.com", "ip")).allowed).toBe(true); }
  now += 60_001;
  expect((await checkEmailRateLimit(store, "owner@example.com", "ip")).allowed).toBe(false);
  entries.clear();
  for (let i = 0; i < 30; i++) expect((await checkEmailRateLimit(store, `user${i}@example.com`, "ip")).allowed).toBe(true);
  expect((await checkEmailRateLimit(store, "another@example.com", "ip")).allowed).toBe(false);
});
