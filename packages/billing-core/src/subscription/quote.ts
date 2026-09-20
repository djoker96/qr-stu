import { nextPeriodEnd, prorationCredit, type BillingCycle, type Currency, type Tier } from "../plans.ts";
import { priceForCurrency } from "../payment/currency.ts";

export interface CheckoutQuote {
  operation: "new" | "renewal" | "change";
  tier: Tier;
  billingCycle: BillingCycle;
  currency: Currency;
  originalAmount: number;
  creditApplied: number;
  amountDue: number;
  daysLeft: number;
  periodDays: 30 | 365;
  periodStart: Date;
  periodEnd: Date;
}

export function quoteCheckout(input: {
  now: Date;
  currency: Currency;
  targetTier: Tier;
  targetCycle: BillingCycle;
  current?: { tier: Tier; cycle: BillingCycle; currency?: Currency; periodEnd: Date | null };
}): CheckoutQuote {
  const { now, currency, targetTier, targetCycle, current } = input;
  const sameSubscription = current?.tier === targetTier && current.cycle === targetCycle;
  const operation = !current ? "new" : sameSubscription ? "renewal" : "change";
  const currentPeriodDays = current?.cycle === "yearly" ? 365 : 30;
  const daysLeft = current?.periodEnd
    ? Math.max(0, Math.ceil((current.periodEnd.getTime() - now.getTime()) / 86_400_000))
    : 0;
  const originalAmount = priceForCurrency(targetTier, targetCycle, currency);
  const creditApplied = operation === "change" && currency === "VND" && current && (current.currency ?? "VND") === "VND"
    ? Math.min(originalAmount, prorationCredit(current.tier, current.cycle, daysLeft, currentPeriodDays))
    : 0;
  const periodStart = operation === "renewal" && current?.periodEnd && current.periodEnd > now
    ? current.periodEnd
    : now;

  return {
    operation,
    tier: targetTier,
    billingCycle: targetCycle,
    currency,
    originalAmount,
    creditApplied,
    amountDue: Math.max(0, originalAmount - creditApplied),
    daysLeft,
    periodDays: targetCycle === "yearly" ? 365 : 30,
    periodStart,
    periodEnd: nextPeriodEnd(targetCycle, periodStart),
  };
}
