import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getCurrentUser } from "@/lib/auth-guard";
import { requireMembership } from "@/lib/workspace-guard";
import { getRateStore } from "@/lib/auth/deps";
import { checkRateLimit } from "@qr/auth";
import { getGateway, ingestWebhook, type WebhookEvent } from "@qr/billing-core";

export const runtime = "nodejs";

async function statusPayload(db: ReturnType<typeof getDb>, session: typeof schema.paymentSessions.$inferSelect) {
  if (session.status !== "paid") return { status: session.status };
  const [subscription, payment] = await Promise.all([
    db.query.subscriptions.findFirst({
      where: session.subscriptionId
        ? eq(schema.subscriptions.id, session.subscriptionId)
        : eq(schema.subscriptions.workspaceId, session.workspaceId),
    }),
    db.query.payments.findFirst({
      columns: { id: true, amount: true, currency: true, planTier: true, billingCycle: true },
      where: and(eq(schema.payments.sessionId, session.id), eq(schema.payments.status, "success")),
    }).catch(() => undefined),
  ]);
  return {
    status: session.status,
    periodEnd: subscription?.currentPeriodEnd?.toISOString(),
    purchase: payment?.planTier && payment.billingCycle ? {
      transactionId: payment.id,
      amount: payment.amount,
      currency: payment.currency,
      planTier: payment.planTier,
      billingCycle: payment.billingCycle,
    } : undefined,
  };
}

// GET /api/checkout-status?sessionId=... — polling endpoint
// Trả status từ DB (được update bởi webhook). Không gọi gateway API.
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const sessionId = url.searchParams.get("sessionId");
  if (!sessionId) return NextResponse.json({ error: "missing_sessionId" }, { status: 400 });

  const db = getDb();
  const session = await db.query.paymentSessions.findFirst({
    where: eq(schema.paymentSessions.id, sessionId),
  });
  if (!session) return NextResponse.json({ error: "not_found" }, { status: 404 });

  // Verify user có quyền billing:write trên workspace này
  await requireMembership(user.id, session.workspaceId, "billing:write");

  // Trả status từ DB: "pending" | "paid" | "expired"
  return NextResponse.json(await statusPayload(db, session));
}

// POST /api/checkout-status  body: { sessionId, force?: boolean }
// Reconciliation requested automatically by the payment screen.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { sessionId?: string; force?: boolean };
  if (!body.sessionId) return NextResponse.json({ error: "missing_sessionId" }, { status: 400 });

  const db = getDb();
  const session = await db.query.paymentSessions.findFirst({
    where: eq(schema.paymentSessions.id, body.sessionId),
  });
  if (!session) return NextResponse.json({ error: "not_found" }, { status: 404 });

  await requireMembership(user.id, session.workspaceId, "billing:write");

  // Nếu đã paid hoặc expired, trả về luôn (không gọi gateway)
  if (session.status !== "pending") {
    return NextResponse.json(await statusPayload(db, session));
  }

  // Force check: gọi adapter API 1 lần
  if (body.force) {
    try {
      const limit = await checkRateLimit(getRateStore(), `billing:reconcile:${session.id}`, { max: 1, windowMs: 25_000 });
      if (!limit.allowed) return NextResponse.json({ status: session.status, throttled: true });
      const adapter = getGateway(session.gateway);
      const result = await adapter.checkStatus(session.gatewayOrderId ?? session.id, { amount: session.amount, orderId: session.id });
      if (
        result.status === "paid" &&
        result.amount === session.amount &&
        result.currency === session.currency &&
        result.providerTransactionId
      ) {
        // Reconcile only with provider-returned identifiers and money values.
        const event: WebhookEvent = {
          gateway: session.gateway,
          eventId: `force-${result.providerTransactionId}`,
          orderId: session.id,
          paymentCode: session.gateway === "sepay" ? session.payContent : undefined,
          occurredAt: result.occurredAt,
          amount: result.amount,
          currency: result.currency,
          success: true,
          providerTransactionId: result.providerTransactionId,
          subscription: result.providerSubscriptionId ? {
            providerSubscriptionId: result.providerSubscriptionId,
            currentPeriodEnd: result.currentPeriodEnd,
          } : undefined,
          raw: { force: true, provider: result },
        };
        const ingested = await ingestWebhook(db, event);
        if (ingested.status === "processed" || ingested.status === "duplicate") {
          const stored = await db.query.paymentSessions.findFirst({ where: eq(schema.paymentSessions.id, session.id) });
          return NextResponse.json(stored ? await statusPayload(db, stored) : { status: "unknown" });
        }
        console.warn("billing.reconciliation_review", { sessionId: session.id, gateway: session.gateway, result: ingested });
        return NextResponse.json({ status: "unknown", error: "payment_requires_review" });
      }
      if (result.status === "unknown") {
        console.warn("billing.reconciliation_unavailable", { sessionId: session.id, gateway: session.gateway });
        return NextResponse.json({ status: "unknown", error: "reconciliation_unavailable" }, { status: 503 });
      }
      return NextResponse.json({ status: result.status === "paid" ? "unknown" : result.status });
    } catch {
      console.warn("billing.reconciliation_failed", { sessionId: session.id, gateway: session.gateway });
      return NextResponse.json({ status: "unknown", error: "reconciliation_unavailable" }, { status: 503 });
    }
  }

  return NextResponse.json({ status: session.status });
}
