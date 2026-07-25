import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { accountUsage, getLimits } from "@qr/billing-core";
import { requireUser } from "@/lib/auth-guard.ts";
import { planForWorkspace } from "@/lib/plan-guard.ts";
import { PLANS, TIER_LIST, planPricing, type Tier } from "@/lib/plan-copy.ts";
import dynamicImport from "next/dynamic";

const BillingPanel = dynamicImport(() => import("./billing-panel.tsx"), {
  loading: () => <div className="p-8 text-center text-muted-foreground">Đang tải...</div>,
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fmtVnd(n: number): string {
  if (n <= 0) return "0đ";
  return n.toLocaleString("vi-VN") + "đ";
}

export default async function BillingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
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
          status: schema.subscriptions.status,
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
          planTier: schema.paymentSessions.planTier,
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
    : { workspaces: 0, qrTotal: 0, dynamicQr: 0, campaigns: 0, scans: 0, seats: 1 };

  const billingCycle = (recentSessions[0]?.billingCycle ?? "monthly") as
    | "monthly"
    | "yearly";

  const planPrices = Object.fromEntries(
    TIER_LIST.map((t) => {
      const p = planPricing(t);
      return [t, { monthly: p.monthly, yearly: p.yearlyTotal, monthlyEquivYearly: p.yearlyMonthly }];
    }),
  ) as Record<Tier, { monthly: string; yearly: string; monthlyEquivYearly: string }>;

  const currentPrice =
    limits.priceMonthly < 0
      ? "Liên hệ"
      : limits.priceMonthly === 0
        ? "0đ"
        : billingCycle === "yearly"
          ? `${planPrices[tier].monthlyEquivYearly} / tháng (trả theo năm)`
          : `${planPrices[tier].monthly} / tháng`;

  const invoices = invoiceRows.map((r) => ({
    id: r.id,
    number: r.number,
    amount: fmtVnd(r.amount),
    issuedAt: r.issuedAt,
    gateway: r.gateway,
    planName: r.planTier ? PLANS[r.planTier as Tier].name : "—",
    paid: r.payStatus === "success",
  }));

  return (
    <div className="flex flex-col gap-5 p-6 max-w-275 w-full">
      <BillingPanel
        workspaceId={id}
        tier={tier}
        planName={PLANS[tier].name}
        billingCycle={billingCycle}
        currentPrice={currentPrice}
        renewsAt={sub[0]?.currentPeriodEnd ?? null}
        cancelAtPeriodEnd={sub[0]?.cancelAtPeriodEnd ?? false}
        subStatus={sub[0]?.status ?? "active"}
        usage={{
          qrTotal: usage.qrTotal,
          qrLimit: limits.qrLimit,
          dynamicQr: usage.dynamicQr,
          dynamicQrLimit: limits.dynamicQrLimit,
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
