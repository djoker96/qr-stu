import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import Negotiator from "negotiator";
import { marketingMarkdown } from "./lib/marketing-markdown.ts";
import {
  OAUTH_AUTHORIZE_PATH, OAUTH_CONSENT_PATH, OAUTH_DECISION_PATH, OAUTH_DOC_PATH, OAUTH_JWKS_PATH,
  OAUTH_METADATA_PATH, OAUTH_QR_PATH, OAUTH_RESOURCE_METADATA_PATH, OAUTH_TOKEN_PATH,
} from "./lib/agent-oauth/paths.ts";
import { isPublicContentPath } from "@qr/qr-core/public-routes";
import { AGENT_SEARCH_DOC_PATH, AGENT_SEARCH_PATH, API_CATALOG_PATH, API_DOC_PATH, API_GUIDES_PATH, MARKDOWN_CONTENT_TYPE, MCP_CARD_PATH, MCP_PATH, OPENAPI_PATH, PUBLIC_CONTENT_SIGNAL } from "./lib/discovery-paths.ts";
import { appOrigin, siteOrigin, scanOrigin, managerOrigin, splitOrigins, requestOrigin, requestUrl } from "./lib/urls.ts";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  getPublicRoute,
  isLocale,
  localizedPath,
  negotiateLocale,
  stripLocalePrefix,
  type Locale,
  type PublicRoute,
} from "./i18n/config.ts";

const oauthBrowserPaths = [OAUTH_AUTHORIZE_PATH, OAUTH_CONSENT_PATH, OAUTH_DECISION_PATH];
const oauthSitePaths = [OAUTH_METADATA_PATH, OAUTH_RESOURCE_METADATA_PATH, OAUTH_JWKS_PATH, OAUTH_TOKEN_PATH, OAUTH_QR_PATH, OAUTH_DOC_PATH];

function contentSecurityPolicy(nonce: string, oauthBrowser: boolean): string {
  if (oauthBrowser) {
    return [
      "default-src 'self'",
      `script-src 'self' 'nonce-${nonce}'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; ");
  }
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' https://challenges.cloudflare.com https://cdn.paddle.com https://www.googletagmanager.com${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https: wss:",
    "frame-src 'self' https://challenges.cloudflare.com https://*.paddle.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://pay.sepay.vn https://pay-sandbox.sepay.vn https://pgapi.sepay.vn https://pgapi-sandbox.sepay.vn",
    "frame-ancestors 'none'",
  ].join("; ");
}

function withContentSecurityPolicy<T extends Response>(response: T, policy: string): T {
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

function normalizedPath(pathname: string): string {
  if (pathname === "/") return pathname;
  return pathname.replace(/\/+$/, "") || "/";
}

function isPublicQrPath(pathname: string): boolean {
  return pathname === "/p" || pathname.startsWith("/p/");
}

function setLocaleCookie(response: NextResponse, locale: Locale): void {
  response.cookies.set(LOCALE_COOKIE, locale, {
    maxAge: LOCALE_COOKIE_MAX_AGE,
    path: "/",
    sameSite: "lax",
    secure: (process.env.PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_APP_URL)?.startsWith("https://")
      ?? process.env.NODE_ENV === "production",
  });
}

function localeFromRequest(request: NextRequest): Locale {
  const stored = request.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(stored)) return stored;
  return negotiateLocale(request.headers.get("accept-language"));
}

export async function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const pathname = normalizedPath(request.nextUrl.pathname);
  const oauthBrowser = oauthBrowserPaths.includes(pathname);
  const cspHeader = contentSecurityPolicy(nonce, oauthBrowser);
  const prefixed = stripLocalePrefix(pathname);
  const pagePath = prefixed?.pathname ?? pathname;
  const publicRoute = getPublicRoute(pathname);
  const split = splitOrigins();
  const origin = requestOrigin(request);
  if ((oauthBrowser && origin !== appOrigin()) || (oauthSitePaths.includes(pathname) && origin !== siteOrigin())) {
    return new NextResponse(null, { status: 404 });
  }
  const onApp = split && origin === appOrigin();
  const onSite = split && origin === siteOrigin();
  const onScan = split && origin === scanOrigin();
  const managerConfigured = Boolean(process.env.PUBLIC_MANAGER_URL);
  const onManager = managerConfigured && origin === managerOrigin();
  const appPage = ["/login", "/register", "/invite", "/reset", "/verify", "/dashboard", "/workspaces", "/settings", "/admin"]
    .some((path) => pagePath === path || pagePath.startsWith(`${path}/`));
  const go = (path: string, base: string) => {
    const url = new URL(path, base);
    url.search = request.nextUrl.search;
    const response = NextResponse.redirect(url, 307);
    response.headers.set("cache-control", "private, no-store");
    return withContentSecurityPolicy(response, cspHeader);
  };
  if (onManager) {
    const allowed = pathname === "/" || pathname === "/login" || pathname === "/theme-init.js" ||
      pathname === "/QR-STU-FAVICON.svg" || pathname === "/admin" || pathname.startsWith("/admin/") ||
      pathname.startsWith("/api/admin/") || pathname.startsWith("/api/manager/auth/");
    if (!allowed) return new NextResponse(null, { status: 404 });
  } else if (managerConfigured && pathname.startsWith("/api/admin/")) {
    return new NextResponse(null, { status: 404 });
  } else if (managerConfigured && pathname.startsWith("/api/manager/")) {
    return new NextResponse(null, { status: 404 });
  }
  if (managerConfigured && !onManager && (pathname === "/admin" || pathname.startsWith("/admin/"))) {
    return go(pathname, managerOrigin());
  }
  if (managerConfigured && !onManager && pathname === "/manager-login") return new NextResponse(null, { status: 404 });
  if (onManager && pathname === "/") {
    const headers = new Headers(request.headers);
    headers.set("x-pathname", "/admin");
    headers.set("x-surface", "manager");
    headers.set("x-nonce", nonce);
    const url = request.nextUrl.clone();
    url.pathname = "/admin";
    const response = NextResponse.rewrite(url, { request: { headers } });
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return withContentSecurityPolicy(response, cspHeader);
  }
  if (onManager && pathname === "/login") {
    const headers = new Headers(request.headers);
    headers.set("x-pathname", "/manager-login");
    headers.set("x-surface", "manager");
    headers.set("x-nonce", nonce);
    const url = request.nextUrl.clone();
    url.pathname = "/manager-login";
    const response = NextResponse.rewrite(url, { request: { headers } });
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return withContentSecurityPolicy(response, cspHeader);
  }
  if (onScan) {
    if (!isPublicContentPath(pathname)) return new NextResponse(null, { status: 404 });
    // Public handlers own their CSP (PDF scripts, password forms and embeds).
    return NextResponse.next();
  }
  if (split && (onSite || onApp) && (pathname.startsWith("/p/") || pathname.startsWith("/api/public/qr/") || pathname.startsWith("/api/render/"))) {
    const path = pathname.replace(/^\/api\/render\//, "/p/");
    return go(path, scanOrigin());
  }
  if (onSite && appPage) return go(pathname, appOrigin());
  if (onApp && pathname === "/robots.txt") return new NextResponse("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
  if (onApp && pathname === "/sitemap.xml") return go(pathname, siteOrigin());
  if ([AGENT_SEARCH_PATH, AGENT_SEARCH_DOC_PATH].includes(pathname) && origin !== siteOrigin()) {
    return new NextResponse(null, { status: 404 });
  }
  const discoveryApi = [API_GUIDES_PATH, MCP_PATH, MCP_CARD_PATH].includes(pathname);
  if (onApp && (discoveryApi || pathname.startsWith("/.well-known/agent-skills/") ||
    [API_DOC_PATH, OPENAPI_PATH, API_CATALOG_PATH, "/.well-known/ai-catalog.json", "/.well-known/mcp/server-card.json"].includes(pathname))) {
    return new NextResponse(null, { status: 404 });
  }
  if (onSite && (pathname.startsWith("/api/auth/") || pathname.startsWith("/api/integrations/"))) {
    if (request.method === "GET") return go(pathname, appOrigin());
    return NextResponse.json({ error: "use_dashboard" }, { status: 409 });
  }
  if (onSite && pathname.startsWith("/api/") && !discoveryApi && !["/api/health", "/api/locale", OAUTH_QR_PATH, OAUTH_TOKEN_PATH].includes(pathname) &&
    !["/api/handoff/", "/api/webhooks/", "/api/internal/", "/api/cron/"].some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  if (onApp && publicRoute?.surface === "marketing" && publicRoute.pathname !== "/") {
    return go(pathname, siteOrigin());
  }
  if (onApp && pagePath === "/dashboard") return go("/", appOrigin());
  if (onApp && (appPage || pagePath === "/") && !request.cookies.has("qr_session") && !request.cookies.has("qr_handoff_checked")) {
    const url = new URL("/api/handoff/start", appOrigin());
    url.searchParams.set("next", pathname + request.nextUrl.search);
    const response = NextResponse.redirect(url, 307);
    response.headers.set("cache-control", "private, no-store");
    return withContentSecurityPolicy(response, cspHeader);
  }
  const unsafeMethod = !["GET", "HEAD", "OPTIONS"].includes(request.method);
  // Provider callbacks are authenticated by their gateway signature/secret,
  // not by a browser Origin header (Paddle/SePay may send cross-site requests).
  const isProviderWebhook = pathname.startsWith("/api/webhooks/");
  if (pathname.startsWith("/api/") && unsafeMethod && !isProviderWebhook) {
    const origin = request.headers.get("origin");
    const fetchSite = request.headers.get("sec-fetch-site");
    const allowedOrigins = new Set([requestOrigin(request)]);
    if (onApp && pathname === "/api/qr-art" && request.method === "POST") allowedOrigins.add(siteOrigin());
    for (const configured of split ? [] : [process.env.PUBLIC_APP_URL, process.env.NEXT_PUBLIC_APP_URL]) {
      if (!configured) continue;
      try {
        allowedOrigins.add(new URL(configured).origin);
      } catch {}
    }

    if (fetchSite === "cross-site" || ((onManager || pathname.startsWith("/api/admin/")) && origin !== requestOrigin(request)) ||
      (origin !== null && !allowedOrigins.has(origin))) {
      return withContentSecurityPolicy(NextResponse.json({ error: "forbidden_origin" }, { status: 403 }), cspHeader);
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  requestHeaders.set("x-return-to", request.nextUrl.pathname + request.nextUrl.search);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader);
  if (onApp) requestHeaders.set("x-surface", "app");
  else if (publicRoute?.published && publicRoute.surface === "marketing" && origin === siteOrigin()) {
    requestHeaders.set("x-surface", "marketing");
  }
  if (onApp && pagePath === "/") {
    requestHeaders.set("x-pathname", "/");
    if (prefixed) requestHeaders.set("x-locale", prefixed.locale);
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    const response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return withContentSecurityPolicy(response, cspHeader);
  }
  if (oauthBrowser || pathname === "/transfer" || pathname.startsWith("/api/handoff/")) {
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return withContentSecurityPolicy(response, cspHeader);
  }
  if (publicRoute && !publicRoute.published) return new NextResponse(null, { status: 404 });

  if (prefixed && publicRoute) {
    if (!publicRoute.locales.includes(prefixed.locale)) {
      if (publicRoute.fallbackLocale) {
        const url = requestUrl(request);
        url.pathname = localizedPath(publicRoute.fallbackLocale, publicRoute.pathname);
        return withContentSecurityPolicy(NextResponse.redirect(url, 308), cspHeader);
      }
      return new NextResponse(null, { status: 404 });
    }
    if (prefixed.locale === DEFAULT_LOCALE) {
      const url = requestUrl(request);
      url.pathname = publicRoute.pathname;
      const response = NextResponse.redirect(url, 308);
      if (publicRoute.surface === "app") setLocaleCookie(response, prefixed.locale);
      return withContentSecurityPolicy(response, cspHeader);
    }
    requestHeaders.set("x-locale", prefixed.locale);
    const url = request.nextUrl.clone();
    url.pathname = publicRoute.pathname;
    const response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    if (publicRoute.surface === "marketing") {
      const marketing = await marketingResponse(request, publicRoute, prefixed.locale, origin, response);
      return withContentSecurityPolicy(marketing, cspHeader);
    }
    setLocaleCookie(response, prefixed.locale);
    return withContentSecurityPolicy(response, cspHeader);
  }

  if (publicRoute) {
    const rewrittenLocale = request.headers.get("x-locale");
    const rewrittenPath = request.headers.get("x-pathname");
    const rewritten = rewrittenPath ? stripLocalePrefix(normalizedPath(rewrittenPath)) : null;
    const locale = publicRoute.surface === "marketing"
      ? rewritten?.pathname === publicRoute.pathname && publicRoute.locales.includes(rewritten.locale)
        ? rewritten.locale
        : DEFAULT_LOCALE
      : isLocale(rewrittenLocale) ? rewrittenLocale : localeFromRequest(request);
    requestHeaders.set("x-locale", locale);
    if (publicRoute.surface === "app" && locale !== DEFAULT_LOCALE && !isLocale(rewrittenLocale)) {
      const url = requestUrl(request);
      url.pathname = localizedPath(locale, pathname);
      const response = NextResponse.redirect(url, 307);
      setLocaleCookie(response, locale);
      return withContentSecurityPolicy(response, cspHeader);
    }
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    if (publicRoute.surface === "marketing") {
      const marketing = await marketingResponse(request, publicRoute, locale, origin, response);
      return withContentSecurityPolicy(marketing, cspHeader);
    }
    setLocaleCookie(response, locale);
    return withContentSecurityPolicy(response, cspHeader);
  }

  if (isPublicQrPath(pathname)) {
    const locale = localeFromRequest(request);
    requestHeaders.set("x-locale", locale);
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    setLocaleCookie(response, locale);
    return withContentSecurityPolicy(response, cspHeader);
  }

  if (onManager || !pathname.startsWith("/api/")) requestHeaders.set("x-surface", onManager ? "manager" : "app");
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (onManager) {
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return withContentSecurityPolicy(response, cspHeader);
}

async function marketingResponse(
  request: NextRequest, page: PublicRoute, locale: Locale, origin: string, response: Response,
) {
  const accept = request.headers.get("accept") ?? undefined;
  if (accept && origin === siteOrigin() && ["GET", "HEAD"].includes(request.method)) {
    const mediaType = new Negotiator({ headers: { accept } }).mediaType(["text/html; charset=utf-8", MARKDOWN_CONTENT_TYPE]);
    if (mediaType === MARKDOWN_CONTENT_TYPE) {
      response = await marketingMarkdown(new URL(localizedPath(locale, page.pathname), origin), locale, request.method);
    }
  }

  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Content-Signal", PUBLIC_CONTENT_SIGNAL);
  if (page.pathname === "/") {
    response.headers.append("Link", `<${API_CATALOG_PATH}>; rel="api-catalog", <${API_DOC_PATH}>; rel="service-doc"`);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
