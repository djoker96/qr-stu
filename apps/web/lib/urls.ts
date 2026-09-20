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

export function publicQrOrigin(): string {
  return splitOrigins() ? scanOrigin() : appOrigin();
}

/** next start constructs request.url from its listen address behind a Tunnel.
 * Only map Host to configured origins; never trust an arbitrary forwarded host. */
export function requestOrigin(request: Request): string {
  const hosts = [request.headers.get("host"), request.headers.get("x-forwarded-host")]
    .flatMap((value) => value?.split(",") ?? [])
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  for (const origin of [siteOrigin(), appOrigin(), scanOrigin()]) {
    if (hosts.includes(new URL(origin).host)) return origin;
  }
  return new URL(request.url).origin;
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
