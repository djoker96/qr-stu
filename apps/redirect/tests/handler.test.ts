import { test, expect, describe } from "bun:test";
import handler, { PasswordAttemptLimiter, type Env, type ScanEvent } from "../src/index.ts";
import type { CachedQr } from "../src/cache.ts";
import { hashQrPassword } from "@qr/qr-core/password-hash";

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
    PASSWORD_LIMITER: {
      idFromName: (name: string) => name,
      get: () => ({ fetch: async () => new Response(null, { status: 204 }) }),
    },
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
    expect(res.headers.get("location")).toBe(new URL("https://dest.vn").href);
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

  test("a pasted link with oversized or invalid UTM stays intact and does not poison the scan batch", async () => {
    const destination = "https://example.com/?utm_source=poster&utm_medium=%00&utm_content=" + "a".repeat(513);
    const { env, ctx, sent, flush } = setup({
      campaign: { qrId: "q-campaign", destination, status: "active" },
    });
    const res = await handler.fetch(req("campaign"), env, ctx);
    expect(res.headers.get("location")).toBe(destination);
    await flush();
    expect(sent[0]).toMatchObject({ utmSource: "poster", utmMedium: null, utmContent: null });
  });

  test("a limited link writes only the updated count on the first scan after a cache miss", async () => {
    const { env, ctx, originCalls } = setup({}, {
      once: { status: 200, body: { qrId: "q-once", destination: "https://example.com/", status: "active", scanLimit: 1 } },
    });
    const writes: number[] = [];
    const put = env.QR_CACHE.put.bind(env.QR_CACHE);
    env.QR_CACHE.put = async (key, value) => {
      if (key === "once") writes.push(JSON.parse(String(value)).scanCount);
      return put(key, value);
    };
    expect((await handler.fetch(req("once"), env, ctx)).status).toBe(302);
    expect((await handler.fetch(req("once"), env, ctx)).status).toBe(410);
    expect(writes).toEqual([1]);
    expect(originCalls()).toBe(1);
  });

  test("routes per scan using the preferred language and device even after a cache miss", async () => {
    const { env, ctx, originCalls } = setup({}, {
      campaign: {
        status: 200,
        body: {
          qrId: "q-campaign",
          status: "active",
          destination: "https://default.vn/",
          rules: [
            { conditions: { languages: ["en"] }, destination: "https://en.example.com/" },
            { conditions: { languages: ["vi"], devices: ["mobile"] }, destination: "https://vi.example.com/" },
          ],
        },
      },
    });
    const mobile = await handler.fetch(req("campaign"), env, ctx);
    expect(mobile.headers.get("location")).toBe("https://vi.example.com/");
    const desktop = await handler.fetch(req("campaign", { ua: "Mozilla/5.0 (Windows NT 10.0)" }), env, ctx);
    expect(desktop.headers.get("location")).toBe("https://default.vn/");
    expect(originCalls()).toBe(1);
  });

  test("only the actual hosted destination handles its own password prompt", async () => {
    const hosted: CachedQr = {
      qrId: "q-protected",
      status: "active",
      destination: "https://q.vn/p/q-protected",
      passwordHash: "hash",
      passwordSalt: "salt",
    };
    const { env, ctx, sent, flush } = setup({
      hosted,
      external: { ...hosted, destination: "https://other.example/p/q-protected" },
      conditional: {
        ...hosted,
        rules: [{ conditions: { countries: ["VN"] }, destination: "https://protected.example/offer" }],
      },
    });
    for (const slug of ["conditional", "external"]) {
      const response = await handler.fetch(req(slug), env, ctx);
      expect(response.status).toBe(401);
      expect(response.headers.get("location")).toBeNull();
    }
    await flush();
    expect(sent).toHaveLength(0);
    const response = await handler.fetch(req("hosted"), env, ctx);
    expect(response.headers.get("location")).toBe(hosted.destination);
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
    expect(res.headers.get("location")).toBe(new URL("https://d2.vn").href);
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
    expect(res.headers.get("location")).toBe(new URL("https://fb.vn").href);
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

  test("before activation there is no redirect, fallback, password prompt or scan", async () => {
    const scheduled: CachedQr = {
      qrId: "q-scheduled",
      destination: "https://main.example/",
      status: "active",
      startsAt: new Date(Date.now() + 60_000).toISOString(),
      fallback: "https://fallback.example/",
      passwordSalt: "salt",
      passwordHash: "hash",
    };
    const { env, ctx, sent, flush } = setup({
      scheduled,
      removed: { ...scheduled, status: "taken_down" },
    });
    const response = await handler.fetch(req("scheduled"), env, ctx);
    expect(response.status).toBe(403);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toContain("chưa có hiệu lực");
    const removed = await handler.fetch(req("removed"), env, ctx);
    expect(removed.status).toBe(410);
    expect(await removed.text()).toContain("đã bị gỡ");
    await flush();
    expect(sent).toHaveLength(0);
  });

  test("startsAt opens the active window and expiry still uses the fallback", async () => {
    const active: CachedQr = {
      qrId: "q-started",
      destination: "https://main.example/",
      status: "active",
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      fallback: "https://fallback.example/",
    };
    const { env, ctx } = setup({
      active,
      ended: { ...active, expiresAt: new Date(Date.now() - 1).toISOString() },
    });
    expect((await handler.fetch(req("active"), env, ctx)).headers.get("location")).toBe(active.destination);
    expect((await handler.fetch(req("ended"), env, ctx)).headers.get("location")).toBe(active.fallback!);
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
    const html = await res.text();
    expect(html).toContain('type="password"');
    expect(html).toContain('<label for="password">Mật khẩu</label>');
    expect(html).toContain('aria-describedby="message"');
    expect(html).not.toContain("https://main.vn");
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
    const upgraded = await hashQrPassword("secret");
    env.fetcher = (async (_input: string | URL | Request, init?: RequestInit) =>
      JSON.parse(String(init?.body)).password === "secret"
        ? Response.json({ passwordHash: upgraded.hash, passwordSalt: upgraded.salt })
        : Response.json({ error: "incorrect_password" }, { status: 401 })) as typeof fetch;

    expect((await handler.fetch(req("protected", {
      method: "POST",
      password: "wrong",
    }), env, ctx)).status).toBe(401);
    const accepted = await handler.fetch(req("protected", {
      method: "POST",
      password: "secret",
    }), env, ctx);
    expect(accepted.status).toBe(302);
    expect(accepted.headers.get("location")).toBe(new URL("https://main.vn").href);
  });

  test("versioned QR passwords are verified by the origin, never by the cached hash alone", async () => {
    const password = await hashQrPassword("secret");
    const { env, ctx, sent, flush } = setup({
      protected: {
        qrId: "q-protected",
        destination: "https://main.vn",
        status: "active",
        passwordSalt: password.salt,
        passwordHash: password.hash,
      },
    });
    const submit = () => handler.fetch(req("protected", { method: "POST", password: "secret" }), env, ctx);
    let reply = () => Response.json({ error: "incorrect_password" }, { status: 401 });
    env.fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
      expect(input).toBe("http://origin/api/internal/qr/protected");
      expect(init?.method).toBe("POST");
      expect(init?.redirect).toBe("manual");
      expect(new Headers(init?.headers).get("x-internal-secret")).toBe(env.INTERNAL_SECRET);
      expect(JSON.parse(String(init?.body))).toEqual({ password: "secret" });
      return reply();
    }) as typeof fetch;
    expect((await submit()).status).toBe(401);
    reply = () => { throw new Error("origin unavailable"); };
    expect((await submit()).status).toBe(503);
    reply = () => Response.json({});
    expect((await submit()).status).toBe(503);
    await flush();
    expect(sent).toHaveLength(0);

    reply = () => Response.json({ passwordHash: password.hash, passwordSalt: password.salt });
    const response = await submit();
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://main.vn/");
    await flush();
    expect(sent).toHaveLength(1);
  });

  test("protected QR password POST returns 429 when the slug limiter blocks it", async () => {
    const { env, ctx, originCalls } = setup({
      protected: {
        qrId: "q-protected",
        destination: "https://main.vn",
        status: "active",
        passwordSalt: "salt",
        passwordHash: "bede90386d450cea8b77b822f8887065e4e5abf132c2f9dccfcc7fbd4cba5e35",
      },
    });
    let attempts = 0;
    (env as unknown as { PASSWORD_LIMITER: { idFromName(name: string): string; get(id: string): { fetch(req: Request): Promise<Response> } } }).PASSWORD_LIMITER = {
      idFromName: (name) => name,
      get: () => ({ fetch: async () => {
        attempts++;
        return new Response(null, { status: 429, headers: { "retry-after": "900" } });
      } }),
    };

    const response = await handler.fetch(req("protected", { method: "POST", password: "secret" }), env, ctx);

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("900");
    expect(attempts).toBe(1);
    expect(originCalls()).toBe(0);
  });

  test("password attempt limiter caps both one IP and a slug-wide distributed attack", async () => {
    const data = new Map<string, unknown>();
    let alarmAt: number | undefined;
    let transactionTail = Promise.resolve();
    const storage = {
      transaction: async <T>(callback: (tx: { get<T>(key: string): Promise<T | undefined>; put<T>(key: string, value: T): Promise<void> }) => Promise<T>) => {
        const previous = transactionTail;
        let release!: () => void;
        transactionTail = new Promise<void>((resolve) => { release = resolve; });
        await previous;
        try {
          return await callback({
            get: async <T>(key: string) => data.get(key) as T | undefined,
            put: async <T>(key: string, value: T) => { data.set(key, value); },
          });
        } finally {
          release();
        }
      },
      get: async <T>(key: string) => data.get(key) as T | undefined,
      setAlarm: async (time: number) => { alarmAt = time; },
      delete: async (key: string) => data.delete(key),
    };
    const limiter = new PasswordAttemptLimiter({ storage } as unknown as DurableObjectState);
    const post = (ip: string) => limiter.fetch(new Request("https://limiter/attempt", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ip }),
    }));

    for (let i = 0; i < 10; i++) expect((await post("1.2.3.4")).status).toBe(204);
    expect((await post("1.2.3.4")).status).toBe(429);
    for (let i = 0; i < 90; i++) expect((await post(`10.0.0.${i}`)).status).toBe(204);
    expect((await post("10.0.0.100")).status).toBe(429);
    expect(alarmAt).toBeGreaterThan(Date.now());

    const concurrentData = new Map<string, unknown>();
    let concurrentTail = Promise.resolve();
    const concurrentState = {
      storage: {
        transaction: async <T>(callback: (tx: { get<T>(key: string): Promise<T | undefined>; put<T>(key: string, value: T): Promise<void> }) => Promise<T>) => {
          const previous = concurrentTail;
          let release!: () => void;
          concurrentTail = new Promise<void>((resolve) => { release = resolve; });
          await previous;
          try {
            return await callback({
              get: async <T>(key: string) => concurrentData.get(key) as T | undefined,
              put: async <T>(key: string, value: T) => { concurrentData.set(key, value); },
            });
          } finally {
            release();
          }
        },
        setAlarm: async () => {},
      },
    };
    const concurrentLimiter = new PasswordAttemptLimiter(concurrentState as unknown as DurableObjectState);
    const concurrentStatuses = await Promise.all(Array.from({ length: 20 }, () => concurrentLimiter.fetch(new Request("https://limiter/attempt", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ip: "192.0.2.1" }),
    }))));
    expect(concurrentStatuses.filter((res) => res.status === 204)).toHaveLength(10);
    expect(concurrentStatuses.filter((res) => res.status === 429)).toHaveLength(10);
  });

  test("bot (HEAD) -> vẫn 302 nhưng scan is_bot=true", async () => {
    const { env, ctx, sent, flush } = setup({ abc: { qrId: "q1", destination: "https://dest.vn", status: "active" } });
    const res = await handler.fetch(req("abc", { method: "HEAD" }), env, ctx);
    expect(res.status).toBe(302);
    await flush();
    expect(sent[0]!.isBot).toBe(true);
  });
});
