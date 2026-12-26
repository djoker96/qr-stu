import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { accountUsage, periodOf, formatMoney, getLimits, type Currency } from "@qr/billing-core";
import { planForWorkspace } from "@/lib/plan-guard.ts";
import {
  PLANS,
  TIER_LIST,
  formatVnd,
  planPricingForCurrency,
  type Tier,
} from "@/lib/plan-copy.ts";
import { dashboardText } from "@/lib/dashboard-copy";
import type { BillingPanelProps } from "@/app/(app)/workspaces/[id]/billing/billing-panel";

export type BillingPanelData = Omit<BillingPanelProps, "workspaceId" | "billingCountry" | "countryOptions" | "view">;

export async function loadBillingPanelData(workspaceId: string, locale: string): Promise<BillingPanelData> {
  const db = getDb();
  const period = periodOf();

  const [sub, recentSessions, invoiceRows] = await Promise.all([
    db
      .select({
        tier: schema.subscriptions.planTier,
        pendingTier: schema.subscriptions.pendingTier,
        billingCycle: schema.subscriptions.billingCycle,
        status: schema.subscriptions.status,
        currency: schema.subscriptions.currency,
        paymentProvider: schema.subscriptions.paymentProvider,
        currentPeriodEnd: schema.subscriptions.currentPeriodEnd,
        cancelAtPeriodEnd: schema.subscriptions.cancelAtPeriodEnd,
      })
      .from(schema.subscriptions)
      .where(eq(schema.subscriptions.workspaceId, workspaceId))
      .limit(1),
    db
      .select({ billingCycle: schema.paymentSessions.billingCycle })
      .from(schema.paymentSessions)
      .where(and(
        eq(schema.paymentSessions.workspaceId, workspaceId),
        eq(schema.paymentSessions.status, "paid"),
      ))
      .orderBy(desc(schema.paymentSessions.createdAt))
      .limit(1),
    db
      .select({
        id: schema.invoices.id,
        number: schema.invoices.number,
        amount: schema.invoices.amount,
        issuedAt: schema.invoices.issuedAt,
        gateway: schema.payments.gateway,
        payStatus: schema.payments.status,
        paymentPlanTier: schema.payments.planTier,
        sessionPlanTier: schema.paymentSessions.planTier,
        currency: schema.invoices.currency,
      })
      .from(schema.invoices)
      .innerJoin(schema.payments, eq(schema.invoices.paymentId, schema.payments.id))
      .leftJoin(schema.paymentSessions, eq(schema.payments.sessionId, schema.paymentSessions.id))
      .where(eq(schema.invoices.workspaceId, workspaceId))
      .orderBy(desc(schema.invoices.issuedAt))
      .limit(10),
  ]);

  const { tier, ownerId, trialActive } = await planForWorkspace(workspaceId);
  const limits = getLimits(tier);
  const usage = ownerId
    ? await accountUsage(db, ownerId, period)
    : { workspaces: 0, qrTotal: 0, campaigns: 0, scans: 0, seats: 1 };
  const billingCycle = tier === "free" || trialActive ? "monthly" : (sub[0]?.billingCycle ?? recentSessions[0]?.billingCycle ?? "monthly") as
    | "monthly"
    | "yearly";
  const planPrices = Object.fromEntries(TIER_LIST.map((planTier) => {
    const vnd = planPricingForCurrency(planTier, "VND", locale);
    const usd = planPricingForCurrency(planTier, "USD", locale);
    return [planTier, {
      monthly: vnd.monthly,
      yearly: vnd.yearlyTotal,
      monthlyEquivYearly: vnd.yearlyMonthly,
      usdMonthly: usd.monthly,
      usdYearly: usd.yearlyTotal,
      usdMonthlyEquivYearly: usd.yearlyMonthly,
      discountPercent: vnd.discountPercent,
      usdDiscountPercent: usd.discountPercent,
    }];
  })) as BillingPanelData["planPrices"];
  const currency = (sub[0]?.currency ?? "VND") as Currency;
  const currencyPricing = planPricingForCurrency(tier, currency, locale);
  const currentPrice = limits.priceMonthly < 0
    ? currency === "USD" ? currencyPricing.monthly : formatVnd(limits.priceMonthly, locale)
    : limits.priceMonthly === 0
      ? currencyPricing.monthly
      : billingCycle === "yearly"
        ? `${currencyPricing.yearlyMonthly} ${dashboardText(locale, "/ tháng (trả theo năm)")}`
        : `${currencyPricing.monthly} ${dashboardText(locale, "/ tháng")}`;

  return {
    tier,
    trialActive,
    pendingTier: sub[0]?.pendingTier,
    planName: PLANS[tier].name,
    billingCycle,
    currentPrice,
    renewsAt: trialActive || tier === "free" ? null : sub[0]?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: !trialActive && tier !== "free" && !!sub[0]?.cancelAtPeriodEnd,
    subStatus: trialActive || tier === "free" ? "active" : sub[0]?.status ?? "active",
    paymentProvider: trialActive || tier === "free" ? null : sub[0]?.paymentProvider ?? null,
    usage: {
      qrTotal: usage.qrTotal,
      qrLimit: limits.qrLimit,
      scans: usage.scans,
      scansLimit: limits.scanQuotaMonthly,
      seats: usage.seats,
      seatsLimit: limits.teamSeats,
      workspaces: usage.workspaces,
      workspacesLimit: limits.maxWorkspaces,
      campaigns: usage.campaigns,
      campaignsLimit: limits.maxCampaigns,
    },
    planPrices,
    invoices: invoiceRows.map((row) => ({
      id: row.id,
      number: row.number,
      amount: formatMoney(row.amount, row.currency as Currency, locale),
      issuedAt: row.issuedAt,
      gateway: row.gateway,
      planName: (row.paymentPlanTier ?? row.sessionPlanTier)
        ? PLANS[(row.paymentPlanTier ?? row.sessionPlanTier) as Tier].name
        : "—",
      paid: row.payStatus === "success",
    })),
  };
}
