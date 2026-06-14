// Edge redirect service — NFR <500ms p95, tách khỏi app chính.
// Flow: slug -> cache (KV) lookup destination -> 302 -> fire scan event async (queue).
// Bot filter: redirect vẫn chạy nhưng gắn cờ is_bot, không tính quota/analytics.

export interface Env {
  QR_CACHE: KVNamespace; // slug -> destination JSON
  SCAN_QUEUE: Queue; // scan events ingest async
}

interface CachedQr {
  qrId: string;
  destination: string;
  status: "active" | "paused" | "expired" | "archived" | "draft";
  fallback?: string;
}

const BOT_UA = /bot|crawler|spider|preview|facebookexternalhit|slurp/i;

function isBot(req: Request): boolean {
  const ua = req.headers.get("user-agent") ?? "";
  if (req.method === "HEAD") return true;
  if (req.headers.get("sec-purpose")?.includes("prefetch")) return true;
  return BOT_UA.test(ua);
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const slug = url.pathname.slice(1);
    if (!slug) return new Response("Not found", { status: 404 });

    const raw = await env.QR_CACHE.get(slug);
    if (!raw) return new Response("QR not found", { status: 404 });

    const qr = JSON.parse(raw) as CachedQr;

    // QR hết hạn / paused -> fallback hoặc trang trạng thái (không redirect link chính)
    if (qr.status !== "active") {
      if (qr.fallback) return Response.redirect(qr.fallback, 302);
      return new Response("QR không còn hoạt động", { status: 410 });
    }

    const bot = isBot(req);
    // fire-and-forget scan event (không chặn redirect)
    ctx.waitUntil(
      env.SCAN_QUEUE.send({
        qrId: qr.qrId,
        isBot: bot,
        ua: req.headers.get("user-agent") ?? "",
        country: req.headers.get("cf-ipcountry") ?? null,
        ts: new Date().toISOString(),
      }),
    );

    return Response.redirect(qr.destination, 302);
  },
};
