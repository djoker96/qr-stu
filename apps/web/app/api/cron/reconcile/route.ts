import { NextResponse } from "next/server";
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
      const adapter = getGateway(session.gateway);
      const result = await adapter.checkStatus(session.gatewayOrderId ?? session.id);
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
          amount: result.amount,
          currency: result.currency,
          success: true,
          providerTransactionId: result.providerTransactionId,
          raw: { cron: true, provider: result },
        };
        const ingested = await ingestWebhook(db, event);
        if (ingested.status === "processed" || ingested.status === "duplicate") processed++;
      } else if (result.status === "pending") {
        // Vẫn pending sau grace → mark expired
        await db
          .update(schema.paymentSessions)
          .set({ status: "expired" })
          .where(eq(schema.paymentSessions.id, session.id));
        expired++;
      }
    } catch {
      // skip individual failures — không block các session khác
    }
  }

  return NextResponse.json({ processed, expired, total: stale.length });
}
