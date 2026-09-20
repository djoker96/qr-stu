import { NextResponse } from "next/server";
import { setTimeout } from "node:timers/promises";
import { eq, and, lt } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getGateway, ingestWebhook, type WebhookEvent } from "@qr/billing-core";

export const runtime = "nodejs";

// POST /api/cron/reconcile  header: X-Cron-Secret: <env CRON_SECRET>
// Defensive: viết sẵn, không trigger ngay. Khi có cron infra → set CRON_SECRET + schedule.
// Reconciliation: query pending sessions quá 30 phút → check provider truth;
// only a confirmed pending response may expire the local session.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "cron_disabled" }, { status: 404 });
  const provided = req.headers.get("x-cron-secret");
  if (provided !== secret) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = getDb();
  const now = new Date();
  // Sessions pending quá 30 phút → check provider or leave unknown untouched.
  const grace = new Date(now.getTime() - 30 * 60_000);
  const stale = await db
    .select()
    .from(schema.paymentSessions)
    .where(
      and(
        eq(schema.paymentSessions.status, "pending"),
        lt(schema.paymentSessions.expiresAt, grace),
      ),
    );

  let processed = 0;
  let expired = 0;
  for (const session of stale) {
    try {
      // API v2 allows 3 requests/second/IP. Leave room between cron requests;
      // concurrent manual checks may still receive 429 and retry later.
      if (session.gateway === "sepay") await setTimeout(400);
      const adapter = getGateway(session.gateway);
      const result = await adapter.checkStatus(session.gatewayOrderId ?? session.id, { amount: session.amount, orderId: session.id });
      if (
        result.status === "paid" &&
        result.amount === session.amount &&
        result.currency === session.currency &&
        result.providerTransactionId
      ) {
        // Reconcile only from provider truth; local session values are used
        // for matching, never to manufacture a successful webhook.
        const event: WebhookEvent = {
          gateway: session.gateway,
          eventId: `cron-${result.providerTransactionId}`,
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
          raw: { cron: true, provider: result },
        };
        const ingested = await ingestWebhook(db, event);
        if (ingested.status === "processed") processed++;
      } else if (result.status === "pending") {
        // Vẫn pending sau grace → mark expired
        await db
          .update(schema.paymentSessions)
          .set({ status: "expired" })
          .where(and(eq(schema.paymentSessions.id, session.id), eq(schema.paymentSessions.status, "pending")));
        expired++;
      }
    } catch {
      // skip individual failures — không block các session khác
    }
  }

  return NextResponse.json({ processed, expired, total: stale.length });
}
