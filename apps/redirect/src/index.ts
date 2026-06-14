// Edge redirect — hot path KV-only, scan fire-and-forget. NFR <500ms p95 (ADR 0002).
import { getCachedQr, getDailySalt, type CacheEnv } from "./cache.ts";
import { isBot } from "./bot.ts";
import { visitorHash, ymdUtc } from "./visitor.ts";
import { expiredPage } from "./status-page.ts";

export interface ScanEvent {
  qrId: string;
  isBot: boolean;
  visitorHash: string;
  country: string | null;
  ua: string;
  ts: string;
}

export interface Env {
  QR_CACHE: KVNamespace;
  SCAN_QUEUE: Queue<ScanEvent>;
  ORIGIN_BASE_URL: string;
  INTERNAL_SECRET: string;
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const slug = new URL(req.url).pathname.slice(1);
    if (!slug) return new Response("Not found", { status: 404 });

    const cacheEnv = env as unknown as CacheEnv;
    const qr = await getCachedQr(cacheEnv, slug);
    if (!qr) return new Response("QR không tồn tại", { status: 404 });

    // QR không active -> fallback URL nếu có, else trang brand 410 (KHÔNG link chính, PRD §12.1).
    if (qr.status !== "active") {
      if (qr.fallback) return Response.redirect(qr.fallback, 302);
      return expiredPage(qr.status); // qr.status đã narrow != "active"
    }

    const bot = isBot(req);
    const ua = req.headers.get("user-agent") ?? "";
    const ip = req.headers.get("cf-connecting-ip") ?? "0.0.0.0";
    const country = req.headers.get("cf-ipcountry");
    const destination = qr.destination;
    const qrId = qr.qrId;

    // Scan fire-and-forget: hash + enqueue trong waitUntil -> KHÔNG chặn redirect.
    ctx.waitUntil(
      (async () => {
        const salt = await getDailySalt(cacheEnv, ymdUtc(new Date()));
        const vh = await visitorHash(ip, ua, salt);
        const event: ScanEvent = {
          qrId,
          isBot: bot,
          visitorHash: vh,
          country,
          ua,
          ts: new Date().toISOString(),
        };
        await env.SCAN_QUEUE.send(event);
      })(),
    );

    return Response.redirect(destination, 302);
  },
};
