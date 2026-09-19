import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getCurrentUser } from "@/lib/auth-guard";
import { requireMembership } from "@/lib/workspace-guard";
import { getGateway, ingestWebhook, type WebhookEvent } from "@qr/billing-core";

export const runtime = "nodejs";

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
  return NextResponse.json({ status: session.status });
}

// POST /api/checkout-status  body: { sessionId, force?: boolean }
// Force check: gọi gateway API 1 lần để check status (manual button "Tôi đã chuyển khoản")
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
    return NextResponse.json({ status: session.status });
  }

  // Force check: gọi adapter API 1 lần
  if (body.force) {
    try {
      const adapter = getGateway(session.gateway);
      const result = await adapter.checkStatus(session.gatewayOrderId ?? session.id, { amount: session.amount });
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
          raw: { force: true, provider: result },
        };
        const ingested = await ingestWebhook(db, event);
        if (ingested.status === "processed" || ingested.status === "duplicate") {
          const stored = await db.query.paymentSessions.findFirst({ where: eq(schema.paymentSessions.id, session.id) });
          return NextResponse.json({ status: stored?.status ?? "unknown" });
        }
        return NextResponse.json({ status: "unknown" });
      }
      return NextResponse.json({ status: result.status === "paid" ? "unknown" : result.status });
    } catch {
      // Gateway error, trả unknown
      return NextResponse.json({ status: "unknown" });
    }
  }

  return NextResponse.json({ status: session.status });
}
