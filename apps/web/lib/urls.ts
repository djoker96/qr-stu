/** Public origins. Keep the single-origin development setup working. */
export function appOrigin(): string {
  return new URL(process.env.PUBLIC_APP_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:4000").origin;
}

export function siteOrigin(): string {
  return new URL(process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:4000").origin;
}

export function scanOrigin(): string {
  return new URL(process.env.REDIRECT_BASE_URL || "http://localhost:8787").origin;
}

export function managerOrigin(): string {
  return new URL(process.env.PUBLIC_MANAGER_URL || appOrigin()).origin;
}

export function publicQrOrigin(): string {
  return splitOrigins() ? scanOrigin() : appOrigin();
}

/** Next may construct request.url from its listen address behind a Tunnel.
 * Prefer Host and the request URL before forwarded host, so a forged forwarded
 * header cannot turn a known dashboard host into the manager host. */
export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("host")?.split(",")[0]?.trim().toLowerCase();
  const directHosts = [host, url.host];
  for (const candidate of directHosts) {
    for (const origin of [siteOrigin(), appOrigin(), scanOrigin(), managerOrigin()]) {
      if (candidate === new URL(origin).host) return origin;
    }
  }
  const internalHost = /^(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|web)(?::\d+)?$/;
  if (internalHost.test(host ?? url.host)) {
    const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim().toLowerCase();
    for (const origin of [siteOrigin(), appOrigin(), scanOrigin(), managerOrigin()]) {
      if (forwarded === new URL(origin).host) return origin;
    }
  }
  return url.origin;
}

export function requestUrl(request: Request): URL {
  const url = new URL(request.url);
  return new URL(url.pathname + url.search, requestOrigin(request));
}

export function splitOrigins(): boolean {
  return siteOrigin() !== appOrigin();
}

export function siteHref(path: string): string {
  return splitOrigins() ? new URL(path, siteOrigin()).href : path;
}

export function appHref(path: string, draft = false): string {
  if (!splitOrigins()) return path;
  // A top-level navigation lets both hosts read their own cookies and storage.
  const url = new URL("/api/handoff/start", appOrigin());
  url.searchParams.set("next", path);
  if (draft) url.searchParams.set("draft", "1");
  return url.href;
}
