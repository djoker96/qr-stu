import { test, expect, describe } from "bun:test";
import { getCachedQr, putQr, invalidate, getDailySalt, type CacheEnv, type CachedQr, type KvLike } from "../src/cache.ts";

// Fake KV in-memory.
class FakeKv implements KvLike {
  store = new Map<string, string>();
  async get(k: string) {
    return this.store.get(k) ?? null;
  }
  async put(k: string, v: string) {
    this.store.set(k, v);
  }
  async delete(k: string) {
    this.store.delete(k);
  }
}

const ACTIVE: CachedQr = { qrId: "q1", destination: "https://dest.vn", status: "active" };

function makeEnv(originResponses: Record<string, { status: number; body?: unknown }>) {
  const calls: string[] = [];
  const fetcher = (async (url: string | URL | Request) => {
    const u = String(url);
    calls.push(u);
    const slug = u.split("/").pop()!;
    const r = originResponses[slug] ?? { status: 404 };
    return new Response(r.body ? JSON.stringify(r.body) : null, { status: r.status });
  }) as unknown as typeof fetch;
  const env: CacheEnv = {
    QR_CACHE: new FakeKv(),
    ORIGIN_BASE_URL: "http://origin",
    INTERNAL_SECRET: "s",
    fetcher,
  };
  return { env, calls };
}

describe("KV cache", () => {
  test("hit: trả từ KV, KHÔNG gọi origin", async () => {
    const { env, calls } = makeEnv({});
    await putQr(env, "abc", ACTIVE);
    const r = await getCachedQr(env, "abc");
    expect(r).toEqual(ACTIVE);
    expect(calls.length).toBe(0); // 0 origin call khi hit
  });

  test("miss: gọi origin 1 lần rồi cache; lần sau hit (0 thêm call)", async () => {
    const { env, calls } = makeEnv({ abc: { status: 200, body: ACTIVE } });
    const r1 = await getCachedQr(env, "abc");
    expect(r1).toEqual(ACTIVE);
    expect(calls.length).toBe(1);
    const r2 = await getCachedQr(env, "abc");
    expect(r2).toEqual(ACTIVE);
    expect(calls.length).toBe(1); // vẫn 1 -> lần 2 hit cache
  });

  test("entry KV hỏng được warm lại từ origin thay vì làm lỗi lượt quét", async () => {
    const { env, calls } = makeEnv({ abc: { status: 200, body: ACTIVE } });
    await env.QR_CACHE.put("abc", "not-json");

    expect(await getCachedQr(env, "abc")).toEqual(ACTIVE);
    expect(calls).toHaveLength(1);
    expect(await getCachedQr(env, "abc")).toEqual(ACTIVE);
    expect(calls).toHaveLength(1);
  });

  test("origin 404 -> null (không cache)", async () => {
    const { env } = makeEnv({});
    expect(await getCachedQr(env, "missing")).toBeNull();
  });

  test("invalidate -> lần sau miss, warm lại", async () => {
    const { env, calls } = makeEnv({ abc: { status: 200, body: ACTIVE } });
    await putQr(env, "abc", ACTIVE);
    await invalidate(env, "abc");
    await getCachedQr(env, "abc");
    expect(calls.length).toBe(1); // phải warm lại sau invalidate
  });

  test("daily salt: sinh 1 lần, ổn định trong ngày", async () => {
    const { env } = makeEnv({});
    const s1 = await getDailySalt(env, "20260614");
    const s2 = await getDailySalt(env, "20260614");
    expect(s1).toBe(s2);
    const s3 = await getDailySalt(env, "20260615");
    expect(s3).not.toBe(s1); // ngày khác -> salt khác
  });
});
