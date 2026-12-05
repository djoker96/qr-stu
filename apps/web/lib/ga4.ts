import { getPublicRoute, stripLocalePrefix } from "@/i18n/config";

export const GA4_ID = "G-JW9DME4QFX";
export const ANALYTICS_CONSENT = "qr_analytics_consent_v2";
export const ANALYTICS_SIGNUP = "qr_analytics_signup";

const SOURCES = new Set(["google", "bing", "yahoo", "chatgpt.com", "perplexity.ai", "claude.ai", "facebook", "zalo", "newsletter"]);
const MEDIUMS = new Set(["organic", "referral", "email", "social", "cpc", "paid_social"]);

export function analyticsDomain(site: string, app: string): string | undefined {
  const marketing = new URL(site).hostname;
  const dashboard = new URL(app).hostname;
  const domain = marketing.replace(/^site\./, "");
  if (domain.includes(".") && dashboard === `dashboard.${domain}`) return domain;
}

export function analyticsPage(href: string, includeAcquisition = true) {
  const url = new URL(href);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  const route = getPublicRoute(pathname);
  const appPath = stripLocalePrefix(pathname)?.pathname ?? pathname;
  let path = "/";
  if (route?.published && !/^\/(invite|reset|verify)$/.test(route.pathname)) path = pathname;
  else if (/^\/(invite|reset|verify)$/.test(appPath)) path = appPath;
  else if (/^\/(settings|dashboard|workspaces)$/.test(appPath)) path = appPath;
  else {
    const workspace = /^\/workspaces\/[^/]+(?:\/(qr|analytics|billing|campaigns|settings)(?:\/([^/]+))?)?/.exec(appPath);
    if (workspace) {
      path = "/workspaces/:workspace";
      const [, section, child] = workspace;
      if (section) path += `/${section}`;
      if (child && section === "qr") path += ["new", "bulk"].includes(child) ? `/${child}` : "/:qr";
      if (child && section === "campaigns") path += child === "new" ? "/new" : "/:campaign";
    }
  }
  const source = includeAcquisition ? url.searchParams.get("utm_source")?.toLowerCase() : undefined;
  const medium = includeAcquisition ? url.searchParams.get("utm_medium")?.toLowerCase() : undefined;
  return {
    page_location: url.origin + path,
    page_title: path,
    ...(source && SOURCES.has(source) ? { campaign_source: source } : {}),
    ...(source && SOURCES.has(source) && medium && MEDIUMS.has(medium) ? { campaign_medium: medium } : {}),
  };
}

export function analyticsReferrer(referrer: string, origins: readonly string[]): string {
  try {
    const url = new URL(referrer);
    if (!["https:", "http:"].includes(url.protocol) || origins.includes(url.origin)) return "";
    return `${url.origin}/`;
  } catch {
    return "";
  }
}

export type BillingFacts = { planTier: string; billingCycle: string; currency: string; amount: number };

export function billingEvent({ planTier, billingCycle, currency, amount }: BillingFacts) {
  if ((planTier !== "pro" && planTier !== "premium") ||
      (billingCycle !== "monthly" && billingCycle !== "yearly") ||
      (currency !== "USD" && currency !== "VND") || !Number.isSafeInteger(amount) || amount <= 0) return;
  const value = currency === "USD" ? amount / 100 : amount;
  return { plan_tier: planTier, billing_cycle: billingCycle, currency, value,
    items: [{ item_id: `${planTier}-${billingCycle}`, price: value, quantity: 1 }] };
}
