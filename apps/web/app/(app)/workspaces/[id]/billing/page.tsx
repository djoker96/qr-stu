import { redirect } from "next/navigation";
import { and, count, desc, eq, lt, ne } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { getLimits, PLANS, getGateway, ingestWebhook, type Tier, type WebhookEvent } from "@qr/billing-core";
import { requireUser } from "@/lib/auth-guard.ts";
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

  const [sub, ws, usage, qrCounts, memberCount, recentSessions, invoiceRows] =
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
        .select({ name: schema.workspaces.name })
        .from(schema.workspaces)
        .where(eq(schema.workspaces.id, id))
        .limit(1),

      db
        .select({
          dynamicQrCount: schema.usageCounters.dynamicQrCount,
          scanCount: schema.usageCounters.scanCount,
        })
        .from(schema.usageCounters)
        .where(
          and(
            eq(schema.usageCounters.workspaceId, id),
            eq(schema.usageCounters.period, period),
          ),
        )
        .limit(1),

      db
        .select({ type: schema.qrCodes.type, cnt: count() })
        .from(schema.qrCodes)
        .where(
          and(
            eq(schema.qrCodes.workspaceId, id),
            ne(schema.qrCodes.status, "archived"),
          ),
        )
        .groupBy(schema.qrCodes.type),

      db
        .select({ cnt: count() })
        .from(schema.workspaceMembers)
        .where(eq(schema.workspaceMembers.workspaceId, id)),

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

  const tier = (sub[0]?.tier ?? "free") as Tier;
  const limits = getLimits(tier);

  // Tổng QR limit theo gói (dùng cho hiển thị thanh usage, không phải enforce)
  const qrLimitByTier: Record<Tier, number> = {
    free: 10,
    pro: 100,
    business: 1000,
    enterprise: -1,
  };
  const qrLimit = qrLimitByTier[tier];
  const billingCycle = (recentSessions[0]?.billingCycle ?? "monthly") as
    | "monthly"
    | "yearly";

  const totalQr = qrCounts.reduce((a, r) => a + r.cnt, 0);
  const dynamicQrUsed = qrCounts.find((r) => r.type === "dynamic")?.cnt ?? 0;
  const scanUsed = usage[0]?.scanCount ?? 0;
  const seatsUsed = memberCount[0]?.cnt ?? 1;

  const planPrices: Record<Tier, { monthly: string; yearly: string; monthlyEquivYearly: string }> =
    {
      free: { monthly: "0đ", yearly: "0đ", monthlyEquivYearly: "0đ" },
      pro: {
        monthly: fmtVnd(PLANS.pro.priceMonthly),
        yearly: fmtVnd(PLANS.pro.priceYearly),
        monthlyEquivYearly: fmtVnd(Math.round(PLANS.pro.priceYearly / 12)),
      },
      business: {
        monthly: fmtVnd(PLANS.business.priceMonthly),
        yearly: fmtVnd(PLANS.business.priceYearly),
        monthlyEquivYearly: fmtVnd(Math.round(PLANS.business.priceYearly / 12)),
      },
      enterprise: { monthly: "Liên hệ", yearly: "Liên hệ", monthlyEquivYearly: "Liên hệ" },
    };

  const currentPrice =
    tier === "enterprise"
      ? "Liên hệ"
      : tier === "free"
        ? "0đ"
        : billingCycle === "yearly"
          ? `${planPrices[tier].monthlyEquivYearly} / tháng (trả theo năm)`
          : `${planPrices[tier].monthly} / tháng`;

  const TIER_NAMES: Record<Tier, string> = {
    free: "Free",
    pro: "Pro",
    business: "Business",
    enterprise: "Enterprise",
  };

  const invoices = invoiceRows.map((r) => ({
    id: r.id,
    number: r.number,
    amount: fmtVnd(r.amount),
    issuedAt: r.issuedAt,
    gateway: r.gateway,
    planName: r.planTier ? TIER_NAMES[r.planTier as Tier] : "—",
    paid: r.payStatus === "success",
  }));

  // Lazy reconciliation: check pending sessions expired (có thể đã paid nhưng webhook chậm/tắc)
  // Fire-and-forget, không block render.
  (async () => {
    try {
      const stale = await db
        .select({ id: schema.paymentSessions.id, gateway: schema.paymentSessions.gateway, amount: schema.paymentSessions.amount })
        .from(schema.paymentSessions)
        .where(
          and(
            eq(schema.paymentSessions.workspaceId, id),
            eq(schema.paymentSessions.status, "pending"),
            lt(schema.paymentSessions.expiresAt, now),
          ),
        );
      for (const s of stale) {
        try {
          const adapter = getGateway(s.gateway);
          const result = await adapter.checkStatus(s.id);
          if (result.status === "paid") {
            // Tạo webhook event giả để ingest (chạy cùng logic webhook thật)
            const event: WebhookEvent = {
              gateway: s.gateway,
              eventId: `lazy-${s.id}-${Date.now()}`,
              orderId: s.id,
              amount: s.amount,
              success: true,
              raw: { lazy: true },
            };
            await ingestWebhook(db, event);
          }
        } catch {
          // skip individual failures
        }
      }
    } catch {
      // fire-and-forget — không block render
    }
  })();

  return (
    <div className="flex flex-col gap-5 p-6 max-w-275 w-full">
      <BillingPanel
        workspaceId={id}
        tier={tier}
        planName={TIER_NAMES[tier]}
        billingCycle={billingCycle}
        currentPrice={currentPrice}
        renewsAt={sub[0]?.currentPeriodEnd ?? null}
        cancelAtPeriodEnd={sub[0]?.cancelAtPeriodEnd ?? false}
        subStatus={sub[0]?.status ?? "active"}
        usage={{
          qrTotal: totalQr,
          qrLimit,
          dynamicQr: dynamicQrUsed,
          dynamicQrLimit: limits.dynamicQrLimit,
          scans: scanUsed,
          scansLimit: limits.scanQuotaMonthly,
          seats: seatsUsed,
          seatsLimit: limits.teamSeats,
        }}
        planPrices={planPrices}
        invoices={invoices}
      />
    </div>
  );
}
