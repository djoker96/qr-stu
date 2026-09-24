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

function req(slug: string, opts: { method?: string; ua?: string; password?: string } = {}) {
  const h = new Headers();
  h.set("user-agent", opts.ua ?? REAL_UA);
  h.set("cf-connecting-ip", "1.2.3.4");
  h.set("cf-ipcountry", "VN");
  h.set("accept-language", "en-US;q=0.7,vi-VN;q=0.9");
  if (opts.password !== undefined) h.set("content-type", "application/x-www-form-urlencoded");
  const request = new Request(`https://q.vn/${slug}`, {
    method: opts.method ?? "GET",
    headers: h,
    body: opts.password === undefined ? undefined : new URLSearchParams({ password: opts.password }),
  });
  Object.defineProperty(request, "cf", { value: { region: "Ho Chi Minh", city: "Ho Chi Minh City" } });
  return request;
}

describe("redirect hot path (Task 5)", () => {
  test("public content proxies the original request and response without recording a scan", async () => {
    const { env, ctx, sent, flush } = setup({});
    const original = new Request("https://scan.qr-stu.com/p/qr-id?x=1", { method: "POST", body: "password=test", headers: { cookie: "qr_access=token" } });
    const response = new Response(null, { status: 303, headers: { location: original.url, "set-cookie": "qr_access=accepted; HttpOnly; Secure", "cache-control": "private, no-store" } });
    env.fetcher = (async (request: Request) => {
      expect(request).toBe(original);
      expect(await request.text()).toBe("password=test");
      expect(request.headers.get("cookie")).toBe("qr_access=token");
      return response;
    }) as typeof fetch;
    expect(await handler.fetch(original, env, ctx)).toBe(response);
    await flush();
    expect(sent).toHaveLength(0);
    expect((await handler.fetch(req("api/auth/login"), env, ctx)).status).toBe(404);
  });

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
    expect(sent[0]!.region).toBe("Ho Chi Minh");
    expect(sent[0]!.city).toBe("Ho Chi Minh City");
    expect(sent[0]!.language).toBe("vi-VN");
  });

  test("records UTM from the destination selected by a redirect rule", async () => {
    const { env, ctx, sent, flush } = setup({
      campaign: {
        qrId: "q-campaign",
        destination: "https://default.vn/?utm_source=default",
        status: "active",
        rules: [{ conditions: { countries: ["VN"] }, destination: "https://rule.vn/?utm_source=facebook&utm_campaign=sale" }],
      },
    });
    await handler.fetch(req("campaign"), env, ctx);
    await flush();
    expect(sent[0]!.utmSource).toBe("facebook");
    expect(sent[0]!.utmCampaign).toBe("sale");
  });

  test("queue consumer forwards message ids and events to the internal endpoint", async () => {
    let received: unknown;
    const { env } = setup({});
    env.fetcher = (async (_url: string | URL | Request, init?: RequestInit) => {
      received = JSON.parse(String(init?.body));
      return new Response(null, { status: 202 });
    }) as typeof fetch;
    const event: ScanEvent = {
      qrId: "q1", isBot: false, visitorHash: "hash", country: "VN", ua: REAL_UA,
      ts: "2026-09-11T00:00:00.000Z",
    };
    const batch = { messages: [{ id: "m1", body: event }] } as unknown as MessageBatch<ScanEvent>;
    await handler.queue(batch, env);
    expect(received).toEqual([{ messageId: "m1", event }]);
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

  test("taken_down không redirect fallback do owner cấu hình", async () => {
    const { env, ctx, sent, flush } = setup({
      moderated: {
        qrId: "q",
        destination: "https://main.vn",
        status: "taken_down",
        fallback: "https://owner.example",
      },
    });

    const res = await handler.fetch(req("moderated"), env, ctx);

    expect(res.status).toBe(410);
    expect(res.headers.get("location")).toBeNull();
    await flush();
    expect(sent).toHaveLength(0);
  });

  test("expired không fallback -> trang brand 410", async () => {
    const { env, ctx } = setup({ e: { qrId: "q", destination: "https://main.vn", status: "expired" } });
    const res = await handler.fetch(req("e"), env, ctx);
    expect(res.status).toBe(410);
    expect(res.headers.get("content-type")).toContain("text/html");
  });

  test("active QR có expiresAt trong quá khứ không redirect destination", async () => {
    const expired = {
      qrId: "q-expired",
      destination: "https://main.vn",
      status: "active",
      expiresAt: "2020-01-01T00:00:00.000Z",
    } as CachedQr & { expiresAt: string };
    const { env, ctx, sent, flush } = setup({ expired });

    const res = await handler.fetch(req("expired"), env, ctx);

    expect(res.status).toBe(410);
    await flush();
    expect(sent).toHaveLength(0);
  });

  test("QR đã đạt scanLimit không redirect destination", async () => {
    const { env, ctx, sent, flush } = setup({
      limited: {
        qrId: "q-limited",
        destination: "https://main.vn",
        status: "active",
        scanLimit: 2,
        scanCount: 2,
      },
    });

    const res = await handler.fetch(req("limited"), env, ctx);

    expect(res.status).toBe(410);
    await flush();
    expect(sent).toHaveLength(0);
  });

  test("lượt quét hợp lệ cập nhật edge count trước lượt kế tiếp", async () => {
    const { env, ctx } = setup({
      once: {
        qrId: "q-once",
        destination: "https://main.vn",
        status: "active",
        scanLimit: 1,
        scanCount: 0,
      },
    });

    expect((await handler.fetch(req("once"), env, ctx)).status).toBe(302);
    expect((await handler.fetch(req("once"), env, ctx)).status).toBe(410);
  });

  test("QR có password không redirect khi chưa nhập mật khẩu", async () => {
    const { env, ctx, sent, flush } = setup({
      protected: {
        qrId: "q-protected",
        destination: "https://main.vn",
        status: "active",
        passwordSalt: "salt",
        passwordHash: "bede90386d450cea8b77b822f8887065e4e5abf132c2f9dccfcc7fbd4cba5e35",
      },
    });

    const res = await handler.fetch(req("protected"), env, ctx);

    expect(res.status).toBe(401);
    expect(res.headers.get("location")).toBeNull();
    expect(await res.text()).toContain("type=\"password\"");
    await flush();
    expect(sent).toHaveLength(0);
  });

  test("chỉ password đúng mới mở redirect", async () => {
    const { env, ctx } = setup({
      protected: {
        qrId: "q-protected",
        destination: "https://main.vn",
        status: "active",
        passwordSalt: "salt",
        passwordHash: "bede90386d450cea8b77b822f8887065e4e5abf132c2f9dccfcc7fbd4cba5e35",
      },
    });

    expect((await handler.fetch(req("protected", {
      method: "POST",
      password: "wrong",
    }), env, ctx)).status).toBe(401);
    const accepted = await handler.fetch(req("protected", {
      method: "POST",
      password: "secret",
    }), env, ctx);
    expect(accepted.status).toBe(302);
    expect(accepted.headers.get("location")).toBe("https://main.vn");
  });

  test("bot (HEAD) -> vẫn 302 nhưng scan is_bot=true", async () => {
    const { env, ctx, sent, flush } = setup({ abc: { qrId: "q1", destination: "https://dest.vn", status: "active" } });
    const res = await handler.fetch(req("abc", { method: "HEAD" }), env, ctx);
    expect(res.status).toBe(302);
    await flush();
    expect(sent[0]!.isBot).toBe(true);
  });
});
