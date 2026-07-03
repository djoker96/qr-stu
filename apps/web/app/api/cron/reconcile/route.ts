import { NextResponse } from "next/server";
import { eq, and, lt } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getGateway, ingestWebhook, type WebhookEvent } from "@qr/billing-core";

export const runtime = "nodejs";

// POST /api/cron/reconcile  header: X-Cron-Secret: <env CRON_SECRET>
// Defensive: viết sẵn, không trigger ngay. Khi có cron infra → set CRON_SECRET + schedule.
// Reconciliation: query pending sessions quá 30 phút (grace) → check gateway API → activate hoặc mark expired.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "cron_disabled" }, { status: 404 });
  const provided = req.headers.get("x-cron-secret");
  if (provided !== secret) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = getDb();
  const now = new Date();
  // Sessions pending quá 30 phút (grace) → check hoặc mark expired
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
      const result = await adapter.checkStatus(session.id);
      if (result.status === "paid") {
        // Tạo webhook event giả để ingest (chạy cùng logic webhook thật)
        const event: WebhookEvent = {
          gateway: session.gateway,
          eventId: `cron-${session.id}-${now.getTime()}`,
          orderId: session.id,
          amount: session.amount,
          success: true,
          raw: { cron: true },
        };
        await ingestWebhook(db, event);
        processed++;
      } else {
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
