import { PLANS, type BillingCycle, type Currency, type Tier } from "../plans.ts";
import type { GatewayName } from "./gateway.ts";

export type { Currency };

export function minorUnit(currency: Currency): number {
  return currency === "USD" ? 100 : 1;
}

export function priceForCurrency(tier: Tier, cycle: BillingCycle, currency: Currency): number {
  const plan = PLANS[tier];
  if (currency === "USD") {
    return cycle === "yearly" ? plan.priceUsdYearly : plan.priceUsdMonthly;
  }
  return cycle === "yearly" ? plan.priceYearly : plan.priceMonthly;
}

export function formatMoney(amountMinor: number, currency: Currency, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: currency === "USD" ? 2 : 0,
    maximumFractionDigits: currency === "USD" ? 2 : 0,
  }).format(amountMinor / minorUnit(currency));
}

export function normalizeCountry(country: unknown): string {
  const value = country == null ? "VN" : typeof country === "string" ? country : "";
  return value.trim().toUpperCase();
}

export function checkoutPolicy(
  country: unknown,
  gateway: GatewayName,
): { currency: Currency; allowed: boolean } {
  const isVietnam = normalizeCountry(country) === "VN";
  if (gateway === "paddle") return { currency: "USD", allowed: true };
  if (gateway === "sepay") return { currency: "VND", allowed: isVietnam };
  // Legacy gateways remain valid for historical webhooks, but are not offered
  // to new checkout sessions.
  return { currency: "VND", allowed: false };
}
