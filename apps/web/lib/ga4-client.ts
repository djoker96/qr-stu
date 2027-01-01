import { ANALYTICS_CONSENT, GA4_ID, analyticsPage } from "./ga4";

type Params = Record<string, string | number | boolean | { item_id: string; price: number; quantity: number }[]>;
type FunnelEvent =
  | { name: "qr_tool_start"; params: { qr_type: string; surface: "marketing" | "dashboard" } }
  | { name: "sign_up"; params: { method: "email" | "google" | "sso" } }
  | { name: "qr_created"; params: { qr_type: string; plan_tier: string } }
  | { name: "pro_trial_started" | "pro_trial_expired" | "pro_trial_converted"; params: Params }
  | { name: "begin_checkout" | "purchase"; params: Params };

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    "ga-disable-G-JW9DME4QFX"?: boolean;
  }
}

export function analyticsCookie(name: string): string | undefined {
  try {
    return document.cookie.split("; ").find((entry) => entry.startsWith(`${name}=`))?.slice(name.length + 1);
  } catch {
    return undefined;
  }
}

export function analyticsAllowed() {
  return analyticsCookie(ANALYTICS_CONSENT) === "granted" && !window[`ga-disable-${GA4_ID}`];
}

export function setAnalyticsCookie(name: string, value: string, maxAge: number, domain?: string) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${value}; Max-Age=${maxAge}; Path=/; SameSite=Lax${secure}${domain ? `; Domain=${domain}` : ""}`;
}

const sent = new Set<string>();

export function trackFunnelEvent(event: FunnelEvent, once?: string): boolean {
  if (!analyticsAllowed() || !window.gtag) return false;
  const key = once && `qrstudio:ga4:${event.name}:${once}`;
  if (key) {
    if (sent.has(key)) return false;
    try {
      if (localStorage.getItem(key)) return false;
    } catch {
      // Browser storage can be unavailable.
    }
  }
  try {
    window.gtag("event", event.name, {
      ...analyticsPage(location.href, false), language: document.documentElement.lang, ...event.params,
    });
  } catch {
    return false;
  }
  if (key) {
    sent.add(key);
    if (event.name === "purchase" || event.name === "begin_checkout" || event.name.startsWith("pro_trial_")) {
      try { localStorage.setItem(key, "1"); } catch { /* Keep the in-memory guard. */ }
    }
  }
  return true;
}
