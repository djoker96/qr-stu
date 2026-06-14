import { test, expect, describe } from "bun:test";
import handler, { type Env, type ScanEvent } from "../src/index.ts";
import type { CachedQr } from "../src/cache.ts";

const REAL_UA = "Mozilla/5.0 (iPhone) Safari/604.1";

function setup(seed: Record<string, CachedQr>, origin: Record<string, { status: number; body?: unknown }> = {}) {
  const store = new Map<string, string>();
  for (const [k, v] of Object.entries(seed)) store.set(k, JSON.stringify(v));
  const kv = {
    get: async (k: string) => store.get(k) ?? null,
    put: async (k: string, v: string) => void store.set(k, v),
    delete: async (k: string) => void store.delete(k),
  };
  const sent: ScanEvent[] = [];
  const waits: Promise<unknown>[] = [];
  let originCalls = 0;
  const fetcher = (async (url: string | URL | Request) => {
    originCalls++;
    const slug = String(url).split("/").pop()!;
    const r = origin[slug] ?? { status: 404 };
    return new Response(r.body ? JSON.stringify(r.body) : null, { status: r.status });
  }) as unknown as typeof fetch;

  const env = {
    QR_CACHE: kv,
    SCAN_QUEUE: { send: async (m: ScanEvent) => void sent.push(m) },
    ORIGIN_BASE_URL: "http://origin",
    INTERNAL_SECRET: "s",
    fetcher,
  } as unknown as Env;

  const ctx = { waitUntil: (p: Promise<unknown>) => void waits.push(p), passThroughOnException() {} } as unknown as ExecutionContext;
  const flush = () => Promise.all(waits);
  return { env, ctx, sent, flush, originCalls: () => originCalls };
}

function req(slug: string, opts: { method?: string; ua?: string } = {}) {
  const h = new Headers();
  h.set("user-agent", opts.ua ?? REAL_UA);
  h.set("cf-connecting-ip", "1.2.3.4");
  h.set("cf-ipcountry", "VN");
  return new Request(`https://q.vn/${slug}`, { method: opts.method ?? "GET", headers: h });
}

describe("redirect hot path (Task 5)", () => {
  test("active hit -> 302 destination, 0 origin call, scan enqueued (not bot)", async () => {
    const { env, ctx, sent, flush, originCalls } = setup({
      abc: { qrId: "q1", destination: "https://dest.vn", status: "active" },
    });
    const res = await handler.fetch(req("abc"), env, ctx);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://dest.vn");
    expect(originCalls()).toBe(0); // cache hit -> KHÔNG chạm origin/DB
    await flush();
    expect(sent).toHaveLength(1);
    expect(sent[0]!.isBot).toBe(false);
    expect(sent[0]!.visitorHash).toHaveLength(64);
    expect(sent[0]!.country).toBe("VN");
  });

  test("miss -> warm origin -> 302", async () => {
    const { env, ctx, originCalls } = setup({}, { abc: { status: 200, body: { qrId: "q1", destination: "https://d2.vn", status: "active" } } });
    const res = await handler.fetch(req("abc"), env, ctx);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://d2.vn");
    expect(originCalls()).toBe(1);
  });

  test("không tồn tại -> 404", async () => {
    const { env, ctx } = setup({});
    expect((await handler.fetch(req("nope"), env, ctx)).status).toBe(404);
  });

  test("paused + fallback -> 302 fallback (không link chính)", async () => {
    const { env, ctx } = setup({ p: { qrId: "q", destination: "https://main.vn", status: "paused", fallback: "https://fb.vn" } });
    const res = await handler.fetch(req("p"), env, ctx);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://fb.vn");
  });

  test("expired không fallback -> trang brand 410", async () => {
    const { env, ctx } = setup({ e: { qrId: "q", destination: "https://main.vn", status: "expired" } });
    const res = await handler.fetch(req("e"), env, ctx);
    expect(res.status).toBe(410);
    expect(res.headers.get("content-type")).toContain("text/html");
  });

  test("bot (HEAD) -> vẫn 302 nhưng scan is_bot=true", async () => {
    const { env, ctx, sent, flush } = setup({ abc: { qrId: "q1", destination: "https://dest.vn", status: "active" } });
    const res = await handler.fetch(req("abc", { method: "HEAD" }), env, ctx);
    expect(res.status).toBe(302);
    await flush();
    expect(sent[0]!.isBot).toBe(true);
  });
});
