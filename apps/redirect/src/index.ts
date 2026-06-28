// Edge redirect — hot path KV-only, scan fire-and-forget. NFR <500ms p95 (ADR 0002).
import { getCachedQr, getDailySalt, type CacheEnv, type CachedRule } from "./cache.ts";
import { isBot } from "./bot.ts";
import { visitorHash, ymdUtc } from "./visitor.ts";
import { expiredPage, type BrandParams } from "./status-page.ts";
import { parseUa } from "./ua.ts";
import { lookupDomain } from "./domain.ts";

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

      // Custom domain: lookup workspace branding for the status page
      const host = req.headers.get("host") ?? "";
      let brand: BrandParams | undefined;
      if (host && !host.includes("qrcd.") && !host.includes("localhost") && !host.includes("127.0.0.1")) {
        const domainCfg = await lookupDomain(cacheEnv.QR_CACHE, host);
        if (domainCfg) {
          brand = {
            brandColor: domainCfg.brandColor,
            brandLogo: domainCfg.whiteLabelEnabled ? domainCfg.logoUrl : null,
            brandName: domainCfg.whiteLabelEnabled ? domainCfg.workspaceName : null,
          };
        }
      }
      return expiredPage(qr.status, brand);
    }

    const bot = isBot(req);
    const ua = req.headers.get("user-agent") ?? "";
    const ip = req.headers.get("cf-connecting-ip") ?? "0.0.0.0";
    const country = req.headers.get("cf-ipcountry");
    const qrId = qr.qrId;

    // Geo/Device targeting: evaluate rules if present
    let destination = qr.destination;
    if (qr.rules && qr.rules.length > 0) {
      const { device, os, browser } = parseUa(ua);
      const matched = evaluateRules(qr.rules, { country, device, os, browser });
      if (matched) destination = matched;
    }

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

	// ─── Rule evaluation (inline, no external deps) ───────────────

	interface EvalContext {
	  country: string | null;
	  device: string;
	  os: string | null;
	  browser: string | null;
	}

	function evaluateRules(rules: CachedRule[], ctx: EvalContext): string | null {
	  for (const rule of rules) {
	    if (matchesCondition(rule.conditions, ctx)) {
	      return rule.destination;
	    }
	  }
	  return null;
	}

	function matchesCondition(
	  cond: CachedRule["conditions"],
	  ctx: EvalContext,
	): boolean {
	  if (cond.countries && cond.countries.length > 0) {
	    if (!ctx.country || !cond.countries.includes(ctx.country)) return false;
	  }
	  if (cond.devices && cond.devices.length > 0) {
	    if (!cond.devices.includes(ctx.device as "mobile" | "desktop")) return false;
	  }
	  if (cond.os && cond.os.length > 0) {
	    if (!ctx.os || !cond.os.includes(ctx.os)) return false;
	  }
	  if (cond.browsers && cond.browsers.length > 0) {
	    if (!ctx.browser || !cond.browsers.includes(ctx.browser)) return false;
	  }
	  return true;
	}
