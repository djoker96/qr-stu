/**
 * Lightweight UA parser for the redirect edge.
 * Extracts device type, OS, and browser from User-Agent string.
 *
 * This is a pure function — no external dependencies.
 * Mirrors the logic in scan-consumer.ts for consistent matching.
 */

export interface UaResult {
  device: "mobile" | "desktop";
  os: string | null;
  browser: string | null;
}

export function parseUa(ua: string): UaResult {
  const device = /mobile|iphone|android/i.test(ua) ? "mobile" : "desktop";

  const os = /android/i.test(ua)
    ? "Android"
    : /iphone|ipad|ios/i.test(ua)
      ? "iOS"
      : /windows/i.test(ua)
        ? "Windows"
        : /mac os/i.test(ua)
          ? "macOS"
          : /linux/i.test(ua)
            ? "Linux"
            : null;

  const browser = /edg/i.test(ua)
    ? "Edge"
    : /chrome|crios/i.test(ua)
      ? "Chrome"
      : /firefox/i.test(ua)
        ? "Firefox"
        : /safari/i.test(ua)
          ? "Safari"
          : null;

  return { device, os, browser };
}
