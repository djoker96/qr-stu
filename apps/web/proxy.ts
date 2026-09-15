import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  isLocale,
  localizedPath,
  negotiateLocale,
  stripLocalePrefix,
  type Locale,
} from "./i18n/config.ts";

const PUBLIC_PATHS = new Set(["/", "/login", "/register", "/invite", "/reset", "/verify", "/privacy", "/terms"]);

function contentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' https://challenges.cloudflare.com https://cdn.paddle.com${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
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

function withContentSecurityPolicy(response: NextResponse, policy: string): NextResponse {
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

function normalizedPath(pathname: string): string {
  if (pathname === "/") return pathname;
  return pathname.replace(/\/+$/, "") || "/";
}

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.has(normalizedPath(pathname));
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

export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const cspHeader = contentSecurityPolicy(nonce);
  const pathname = normalizedPath(request.nextUrl.pathname);
  const unsafeMethod = !["GET", "HEAD", "OPTIONS"].includes(request.method);
  // Provider callbacks are authenticated by their gateway signature/secret,
  // not by a browser Origin header (Paddle/SePay may send cross-site requests).
  const isProviderWebhook = pathname.startsWith("/api/webhooks/");
  if (pathname.startsWith("/api/") && unsafeMethod && !isProviderWebhook) {
    const origin = request.headers.get("origin");
    const fetchSite = request.headers.get("sec-fetch-site");
    const allowedOrigins = new Set([request.nextUrl.origin]);
    for (const configured of [process.env.PUBLIC_APP_URL, process.env.NEXT_PUBLIC_APP_URL]) {
      if (!configured) continue;
      try {
        allowedOrigins.add(new URL(configured).origin);
      } catch {}
    }

    if (fetchSite === "cross-site" || (origin !== null && !allowedOrigins.has(origin))) {
      return withContentSecurityPolicy(NextResponse.json({ error: "forbidden_origin" }, { status: 403 }), cspHeader);
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const prefixed = stripLocalePrefix(pathname);
  if (prefixed && isPublicPath(prefixed.pathname)) {
    if (prefixed.locale === DEFAULT_LOCALE) {
      const url = request.nextUrl.clone();
      url.pathname = prefixed.pathname;
      const response = NextResponse.redirect(url, 308);
      setLocaleCookie(response, prefixed.locale);
      return withContentSecurityPolicy(response, cspHeader);
    }
    requestHeaders.set("x-locale", prefixed.locale);
    const url = request.nextUrl.clone();
    url.pathname = prefixed.pathname;
    const response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    setLocaleCookie(response, prefixed.locale);
    return withContentSecurityPolicy(response, cspHeader);
  }

  const localeAwareUnprefixed = isPublicPath(pathname) || isPublicQrPath(pathname);
  if (localeAwareUnprefixed) {
    const rewrittenLocale = request.headers.get("x-locale");
    const locale = isLocale(rewrittenLocale) ? rewrittenLocale : localeFromRequest(request);
    requestHeaders.set("x-locale", locale);
    if (isPublicPath(pathname) && locale !== DEFAULT_LOCALE && !isLocale(rewrittenLocale)) {
      const url = request.nextUrl.clone();
      url.pathname = localizedPath(locale, pathname);
      const response = NextResponse.redirect(url, 307);
      setLocaleCookie(response, locale);
      return withContentSecurityPolicy(response, cspHeader);
    }
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    setLocaleCookie(response, locale);
    return withContentSecurityPolicy(response, cspHeader);
  }

  if (!pathname.startsWith("/api/")) requestHeaders.set("x-surface", "app");
  return withContentSecurityPolicy(NextResponse.next({ request: { headers: requestHeaders } }), cspHeader);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
