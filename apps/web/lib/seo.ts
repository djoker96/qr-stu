const PRODUCTION_MARKETING_ORIGIN = "https://qr-stu.com";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]"]);

export function marketingOrigin(): string {
  const configured = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? PRODUCTION_MARKETING_ORIGIN);
  return LOCAL_HOSTS.has(configured.hostname) ? PRODUCTION_MARKETING_ORIGIN : configured.origin;
}

export function marketingUrl(pathname: string): string {
  return new URL(pathname, `${marketingOrigin()}/`).toString();
}
