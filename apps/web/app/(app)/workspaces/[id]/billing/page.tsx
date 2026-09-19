import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { accountUsage, formatMoney, getLimits, type Currency } from "@qr/billing-core";
import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/auth-guard.ts";
import { planForWorkspace } from "@/lib/plan-guard.ts";
import { PLANS, TIER_LIST, formatVnd, planPricingForCurrency, type Tier } from "@/lib/plan-copy.ts";
import { dashboardText } from "@/lib/dashboard-copy";
import PageSkeleton from "@/components/page-skeleton";
import dynamicImport from "next/dynamic";

const BillingPanel = dynamicImport(() => import("./billing-panel.tsx"), {
  loading: () => <PageSkeleton stats={3} chart={false} rows={5} maxWidth={1100} />,
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function BillingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const locale = await getLocale();
  const { id } = await params;
  const db = getDb();

  const role = await getMembership(db, id, user.id);
  if (!role) redirect("/workspaces");

  const now = new Date();
  const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const [sub, recentSessions, invoiceRows] =
    await Promise.all([
      db
        .select({
          tier: schema.subscriptions.planTier,
          billingCycle: schema.subscriptions.billingCycle,
          status: schema.subscriptions.status,
          currency: schema.subscriptions.currency,
          paymentProvider: schema.subscriptions.paymentProvider,
          currentPeriodEnd: schema.subscriptions.currentPeriodEnd,
          cancelAtPeriodEnd: schema.subscriptions.cancelAtPeriodEnd,
        })
        .from(schema.subscriptions)
        .where(eq(schema.subscriptions.workspaceId, id))
        .limit(1),

      db
        .select({ billingCycle: schema.paymentSessions.billingCycle })
        .from(schema.paymentSessions)
        .where(
          and(
            eq(schema.paymentSessions.workspaceId, id),
            eq(schema.paymentSessions.status, "paid"),
          ),
        )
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
        .where(eq(schema.invoices.workspaceId, id))
        .orderBy(desc(schema.invoices.issuedAt))
        .limit(10),
    ]);

  // Gói (và mọi hạn mức) tính theo TÀI KHOẢN chủ workspace, không theo từng workspace.
  const { tier, ownerId } = await planForWorkspace(id);
  const limits = getLimits(tier);
  const usage = ownerId
    ? await accountUsage(db, ownerId, period)
    : { workspaces: 0, qrTotal: 0, campaigns: 0, scans: 0, seats: 1 };

  const billingCycle = (sub[0]?.billingCycle ?? recentSessions[0]?.billingCycle ?? "monthly") as
    | "monthly"
    | "yearly";

  const planPrices = Object.fromEntries(
    TIER_LIST.map((t) => {
      const vnd = planPricingForCurrency(t, "VND", locale);
      const usd = planPricingForCurrency(t, "USD", locale);
      return [t, {
        monthly: vnd.monthly,
        yearly: vnd.yearlyTotal,
        monthlyEquivYearly: vnd.yearlyMonthly,
        usdMonthly: usd.monthly,
        usdYearly: usd.yearlyTotal,
        usdMonthlyEquivYearly: usd.yearlyMonthly,
      }];
    }),
  ) as Record<Tier, {
    monthly: string;
    yearly: string;
    monthlyEquivYearly: string;
    usdMonthly: string;
    usdYearly: string;
    usdMonthlyEquivYearly: string;
  }>;

  const currency = (sub[0]?.currency ?? "VND") as Currency;
  const currencyPricing = planPricingForCurrency(tier, currency, locale);

  const currentPrice =
    limits.priceMonthly < 0
          ? currency === "USD" ? currencyPricing.monthly : formatVnd(limits.priceMonthly, locale)
          : limits.priceMonthly === 0
            ? currencyPricing.monthly
            : billingCycle === "yearly"
          ? `${currencyPricing.yearlyMonthly} ${dashboardText(locale, "/ tháng (trả theo năm)")}`
          : `${currencyPricing.monthly} ${dashboardText(locale, "/ tháng")}`;

  const invoices = invoiceRows.map((r) => ({
    id: r.id,
    number: r.number,
    amount: formatMoney(r.amount, r.currency as Currency, locale),
    issuedAt: r.issuedAt,
    gateway: r.gateway,
    planName: (r.paymentPlanTier ?? r.sessionPlanTier) ? PLANS[(r.paymentPlanTier ?? r.sessionPlanTier) as Tier].name : "—",
    paid: r.payStatus === "success",
  }));

  return (
    <div className="flex flex-col gap-5 p-6 max-w-275 w-full">
      <BillingPanel
        workspaceId={id}
        billingCountry={user.country}
        tier={tier}
        planName={PLANS[tier].name}
        billingCycle={billingCycle}
        currentPrice={currentPrice}
        renewsAt={sub[0]?.currentPeriodEnd ?? null}
        cancelAtPeriodEnd={sub[0]?.cancelAtPeriodEnd ?? false}
        subStatus={sub[0]?.status ?? "active"}
        paymentProvider={sub[0]?.paymentProvider ?? null}
        usage={{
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
        }}
        planPrices={planPrices}
        invoices={invoices}
      />
    </div>
  );
}
