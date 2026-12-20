// Edge redirect — hot path KV-only, scan fire-and-forget. NFR <500ms p95 (ADR 0002).
import { getCachedQr, getDailySalt, putQr, type CacheEnv, type CachedRule } from "./cache.ts";
import { isBot } from "./bot.ts";
import { visitorHash, ymdUtc } from "./visitor.ts";
import { expiredPage, passwordRedirectPage, type BrandParams } from "./status-page.ts";
import { parseUa } from "./ua.ts";
import { lookupDomain } from "./domain.ts";
import { isPublicContentPath } from "@qr/qr-core/public-routes";
import {
  parsePreferredLanguage,
  utmFromDestination,
  type ScanEvent,
  type ScanEnvelope,
} from "@qr/qr-core/scan-event";

export type { ScanEvent } from "@qr/qr-core/scan-event";

export interface Env {
  QR_CACHE: KVNamespace;
  SCAN_QUEUE: Queue<ScanEvent>;
  ORIGIN_BASE_URL: string;
  INTERNAL_SECRET: string;
  PASSWORD_LIMITER: DurableObjectNamespace;
  fetcher?: typeof fetch;
}

const PASSWORD_ATTEMPT_WINDOW_MS = 15 * 60_000;
const PASSWORD_ATTEMPTS_PER_IP = 10;
const PASSWORD_ATTEMPTS_PER_SLUG = 100;

interface PasswordAttemptRecord {
  expiresAt: number;
  total: number;
  byIp: Record<string, number>;
}

export class PasswordAttemptLimiter {
  constructor(private readonly state: DurableObjectState) {}

  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const body = await request.json().catch(() => null) as { ip?: unknown } | null;
    if (typeof body?.ip !== "string" || !body.ip || body.ip.length > 128) {
      return new Response(null, { status: 400 });
    }

    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.ip));
    const ipKey = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const result = await this.state.storage.transaction(async (tx) => {
      const now = Date.now();
      let record = await tx.get<PasswordAttemptRecord>("attempts");
      if (!record || record.expiresAt <= now) {
        record = { expiresAt: now + PASSWORD_ATTEMPT_WINDOW_MS, total: 0, byIp: {} };
      }
      const ipCount = record.byIp[ipKey] ?? 0;
      if (record.total >= PASSWORD_ATTEMPTS_PER_SLUG || ipCount >= PASSWORD_ATTEMPTS_PER_IP) {
        return { allowed: false, expiresAt: record.expiresAt };
      }
      record.total++;
      record.byIp[ipKey] = ipCount + 1;
      await tx.put("attempts", record);
      return { allowed: true, expiresAt: record.expiresAt };
    });
    await this.state.storage.setAlarm(result.expiresAt);
    const retryAfter = String(Math.max(1, Math.ceil((result.expiresAt - Date.now()) / 1000)));
    return new Response(null, {
      status: result.allowed ? 204 : 429,
      headers: { "retry-after": retryAfter },
    });
  }

  async alarm(): Promise<void> {
    let nextAlarm: number | undefined;
    await this.state.storage.transaction(async (tx) => {
      const record = await tx.get<PasswordAttemptRecord>("attempts");
      if (!record) return;
      if (record.expiresAt <= Date.now()) await tx.delete("attempts");
      else nextAlarm = record.expiresAt;
    });
    if (nextAlarm !== undefined) await this.state.storage.setAlarm(nextAlarm);
  }
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const pathname = url.pathname;
    if (isPublicContentPath(pathname)) {
      // Worker Route fetches the Tunnel origin while preserving the scan host,
      // body, cookies and streaming response (including Set-Cookie and Location).
      return (env.fetcher ?? fetch)(req);
    }
    if (pathname === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n", {
      headers: { "content-type": "text/plain" },
    });
    if (pathname.includes("/", 1) || !["GET", "HEAD", "POST"].includes(req.method)) {
      return new Response("Not found", { status: 404 });
    }
    const slug = pathname.slice(1);
    if (!slug) return new Response("Not found", { status: 404 });

    const cacheEnv = env as unknown as CacheEnv;
    const qr = await getCachedQr(cacheEnv, slug);
    if (!qr) return new Response("QR không tồn tại", { status: 404 });

    // QR không active -> fallback URL nếu có, else trang brand 410 (KHÔNG link chính, PRD §12.1).
    const expiredByTime = qr.expiresAt !== undefined
      && Date.parse(qr.expiresAt) <= Date.now();
    const scanLimitReached = qr.scanLimit !== undefined
      && (qr.scanCount ?? 0) >= qr.scanLimit;
    if (qr.status !== "active" || expiredByTime || scanLimitReached) {
      if (qr.status !== "taken_down" && qr.fallback) return Response.redirect(qr.fallback, 302);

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
      const reason = expiredByTime || scanLimitReached || qr.status === "active"
        ? "expired"
        : qr.status;
      return expiredPage(reason, brand);
    }

    const requiresPassword = qr.passwordHash && qr.passwordSalt && !isHostedDestination(qr.destination, qr.qrId);
    if (requiresPassword) {
      if (req.method !== "POST") return passwordPage();
      let attempt: Response;
      try {
        const limiter = env.PASSWORD_LIMITER.get(env.PASSWORD_LIMITER.idFromName(slug));
        attempt = await limiter.fetch("https://password-limiter/attempt", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ip: req.headers.get("cf-connecting-ip") ?? "unknown" }),
        });
      } catch {
        return passwordPage("Tạm thời không thể xác minh mật khẩu", 503);
      }
      if (attempt.status === 429) {
        return passwordPage("Thử lại sau ít phút", 429, attempt.headers.get("retry-after") ?? "900");
      }
      if (!attempt.ok) return passwordPage("Tạm thời không thể xác minh mật khẩu", 503);
      const encoded = await req.text();
      if (encoded.length > 4096) return passwordPage("Mật khẩu không hợp lệ");
      const password = new URLSearchParams(encoded).get("password") ?? "";
      if (!password || password.length > 2_000) return passwordPage("Mật khẩu không hợp lệ");
      // The origin supports the full PBKDF2 work factor and upgrades legacy hashes.
      try {
        const verified = await (env.fetcher ?? fetch)(`${env.ORIGIN_BASE_URL}/api/internal/qr/${encodeURIComponent(slug)}`, {
          method: "POST",
          redirect: "manual",
          headers: {
            "content-type": "application/json",
            "x-internal-secret": env.INTERNAL_SECRET,
          },
          body: JSON.stringify({ password }),
        });
        if (verified.status === 401) return passwordPage("Mật khẩu không đúng");
        if (!verified.ok) return passwordPage("Tạm thời không thể xác minh mật khẩu", 503);
        const value = await verified.json() as { passwordHash?: string; passwordSalt?: string };
        if (!value.passwordHash || !value.passwordSalt) return passwordPage("Tạm thời không thể xác minh mật khẩu", 503);
        qr.passwordHash = value.passwordHash;
        qr.passwordSalt = value.passwordSalt;
      } catch {
        return passwordPage("Tạm thời không thể xác minh mật khẩu", 503);
      }
    }

    const bot = isBot(req);
    const ua = req.headers.get("user-agent") ?? "";
    const ip = req.headers.get("cf-connecting-ip") ?? "0.0.0.0";
    const country = req.headers.get("cf-ipcountry");
    const region = typeof req.cf?.region === "string" ? req.cf.region : null;
    const city = typeof req.cf?.city === "string" ? req.cf.city : null;
    const language = parsePreferredLanguage(req.headers.get("accept-language"));
    const qrId = qr.qrId;

    if (!bot && qr.scanLimit !== undefined) {
      qr.scanCount = (qr.scanCount ?? 0) + 1;
      await putQr(cacheEnv, slug, qr);
    }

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
          region,
          city,
          language,
          ua,
          ts: new Date().toISOString(),
          ...utmFromDestination(destination),
        };
        await env.SCAN_QUEUE.send(event);
      })(),
    );

    if (requiresPassword && req.headers.get("accept")?.includes("text/html")) {
      return passwordRedirectPage(destination);
    }
    return Response.redirect(destination, 302);
  },

  async queue(batch: MessageBatch<ScanEvent>, env: Env): Promise<void> {
    const payload: ScanEnvelope[] = batch.messages.map((message) => ({
      messageId: message.id,
      event: message.body,
    }));
    const response = await (env.fetcher ?? fetch)(`${env.ORIGIN_BASE_URL}/api/internal/scans`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-internal-secret": env.INTERNAL_SECRET,
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error(`scan ingest failed: ${response.status}`);
  },
};

// ─── Rule evaluation (inline, no external deps) ───────────────

interface EvalContext {
  country: string | null;
  device: string;
  os: string | null;
  browser: string | null;
}

function isHostedDestination(destination: string, qrId: string): boolean {
  try {
    return new URL(destination).pathname === `/p/${qrId}`;
  } catch {
    return false;
  }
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

function passwordPage(message = "Nhập mật khẩu để tiếp tục", status = 401, retryAfter?: string): Response {
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>QR được bảo vệ</title></head><body><main><h1>QR được bảo vệ</h1>
<p>${message}</p><form method="post"><input name="password" type="password" required autocomplete="current-password">
<button type="submit">Tiếp tục</button></form></main></body></html>`;
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      ...(retryAfter ? { "retry-after": retryAfter } : {}),
    },
  });
}
