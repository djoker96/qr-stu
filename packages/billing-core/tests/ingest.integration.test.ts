import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { ingestWebhook } from "../src/webhook/ingest.ts";
import type { WebhookEvent } from "../src/payment/gateway.ts";

const url = process.env.TEST_DATABASE_URL ?? "";
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });

let wsId: string;
let sessionId: string;

async function reachable(): Promise<boolean> {
  try {
    await sql`select 1`;
    return true;
  } catch {
    return false;
  }
}
const HAS_DB = await reachable();
const d = HAS_DB ? describe : describe.skip;

beforeAll(async () => {
  if (!HAS_DB) return;
  // clean
  await sql`TRUNCATE webhook_logs, payments, payment_sessions, subscriptions, workspaces, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ email: `t${Date.now()}@x.vn` }).returning();
  const [ws] = await db.insert(schema.workspaces).values({ name: "WS", ownerId: u!.id }).returning();
  wsId = ws!.id;
  const [s] = await db
    .insert(schema.paymentSessions)
    .values({
      workspaceId: wsId,
      gateway: "vnpay",
      planTier: "pro",
      billingCycle: "monthly",
      amount: 199_000,
      payContent: "QRSAAS PRO X",
      expiresAt: new Date(Date.now() + 600_000),
    })
    .returning();
  sessionId = s!.id;
});

afterAll(async () => {
  await sql.end();
});

const ev = (over: Partial<WebhookEvent> = {}): WebhookEvent => ({
  gateway: "vnpay",
  eventId: "EVT-1",
  orderId: sessionId,
  amount: 199_000,
  success: true,
  raw: { ok: true },
  ...over,
});

d("webhook ingest idempotency (Task 10, real Postgres)", () => {
  test("xử lý lần đầu -> processed + sub active + session paid", async () => {
    const r = await ingestWebhook(db, ev());
    expect(r.status).toBe("processed");
    const sub = await db.query.subscriptions.findFirst({ where: eq(schema.subscriptions.workspaceId, wsId) });
    expect(sub?.status).toBe("active");
    expect(sub?.planTier).toBe("pro");
    const sess = await db.query.paymentSessions.findFirst({ where: eq(schema.paymentSessions.id, sessionId) });
    expect(sess?.status).toBe("paid");
  });

  test("cùng (gateway,eventId) lần 2 -> duplicate, KHÔNG side-effect thứ 2", async () => {
    const r = await ingestWebhook(db, ev());
    expect(r.status).toBe("duplicate");
    const payments = await db.select().from(schema.payments).where(eq(schema.payments.workspaceId, wsId));
    expect(payments.length).toBe(1); // chỉ 1 payment dù gửi 2 lần
  });

  test("amount mismatch -> refund_required (Q4)", async () => {
    const r = await ingestWebhook(db, ev({ eventId: "EVT-2", amount: 50_000 }));
    expect(r.status).toBe("refund_required");
    if (r.status === "refund_required") expect(r.reason).toBe("amount_mismatch");
  });

  test("session không tồn tại -> refund_required", async () => {
    const r = await ingestWebhook(db, ev({ eventId: "EVT-3", orderId: "00000000-0000-0000-0000-000000000000" }));
    expect(r.status).toBe("refund_required");
  });

  test("gateway báo fail -> ignored_failed", async () => {
    const r = await ingestWebhook(db, ev({ eventId: "EVT-4", success: false }));
    expect(r.status).toBe("ignored_failed");
  });

  test("links a Paddle subscription update to its generated transaction", async () => {
    const [user] = await db.insert(schema.users).values({ email: `paddle-${Date.now()}@x.vn` }).returning();
    const [workspace] = await db.insert(schema.workspaces).values({ name: "Paddle change", ownerId: user!.id }).returning();
    const [subscription] = await db.insert(schema.subscriptions).values({
      workspaceId: workspace!.id,
      planTier: "premium",
      billingCycle: "monthly",
      currency: "USD",
      paymentProvider: "paddle",
      providerSubscriptionId: "sub_existing",
      status: "active",
      currentPeriodEnd: new Date("2027-01-17T00:00:00Z"),
    }).returning();
    const [session] = await db.insert(schema.paymentSessions).values({
      workspaceId: workspace!.id,
      subscriptionId: subscription!.id,
      gateway: "paddle",
      planTier: "premium",
      billingCycle: "yearly",
      currency: "USD",
      amount: 7_050,
      payContent: "PADDLE UPDATE",
      gatewayOrderId: "sub_existing",
      expiresAt: new Date("2027-01-10T00:10:00Z"),
    }).returning();

    const result = await ingestWebhook(db, {
      gateway: "paddle",
      eventId: "EVT-PADDLE-CHANGE",
      orderId: session!.id,
      amount: 7_050,
      currency: "USD",
      success: true,
      occurredAt: new Date("2027-01-10T00:00:00Z"),
      providerTransactionId: "txn_change",
      subscription: {
        providerSubscriptionId: "sub_existing",
        currentPeriodEnd: new Date("2028-01-10T00:00:00Z"),
        status: "active",
      },
      raw: { synthetic: true },
    });

    expect(result.status).toBe("processed");
    expect(await db.query.paymentSessions.findFirst({ where: eq(schema.paymentSessions.id, session!.id) }))
      .toMatchObject({ status: "paid", gatewayOrderId: "txn_change" });
    expect(await db.query.subscriptions.findFirst({ where: eq(schema.subscriptions.id, subscription!.id) }))
      .toMatchObject({ billingCycle: "yearly", currentPeriodEnd: new Date("2028-01-10T00:00:00Z") });
  });

  test("applies a paid Paddle change after a newer subscription webhook", async () => {
    const [user] = await db.insert(schema.users).values({ email: `paddle-order-${Date.now()}@x.vn` }).returning();
    const [workspace] = await db.insert(schema.workspaces).values({ name: "Paddle webhook order", ownerId: user!.id }).returning();
    const [subscription] = await db.insert(schema.subscriptions).values({
      workspaceId: workspace!.id,
      planTier: "premium",
      billingCycle: "monthly",
      currency: "USD",
      paymentProvider: "paddle",
      providerSubscriptionId: "sub_out_of_order",
      status: "active",
      currentPeriodEnd: new Date("2027-01-17T00:00:00Z"),
    }).returning();
    const [session] = await db.insert(schema.paymentSessions).values({
      workspaceId: workspace!.id,
      subscriptionId: subscription!.id,
      gateway: "paddle",
      planTier: "premium",
      billingCycle: "yearly",
      currency: "USD",
      amount: 7_050,
      payContent: "PADDLE UPDATE",
      gatewayOrderId: "sub_out_of_order",
      expiresAt: new Date("2027-01-10T00:10:00Z"),
    }).returning();

    expect((await ingestWebhook(db, {
      gateway: "paddle",
      eventId: "EVT-PADDLE-SUBSCRIPTION-FIRST",
      orderId: "",
      amount: 0,
      currency: "USD",
      success: true,
      eventType: "subscription.updated",
      occurredAt: new Date("2027-01-10T00:00:02Z"),
      subscription: {
        providerSubscriptionId: "sub_out_of_order",
        currentPeriodEnd: new Date("2028-01-10T00:00:00Z"),
        status: "active",
      },
      raw: { synthetic: true },
    })).status).toBe("subscription_updated");

    expect((await ingestWebhook(db, {
      gateway: "paddle",
      eventId: "EVT-PADDLE-TRANSACTION-SECOND",
      orderId: session!.id,
      amount: 7_050,
      currency: "USD",
      success: true,
      eventType: "transaction.paid",
      occurredAt: new Date("2027-01-10T00:00:01Z"),
      providerTransactionId: "txn_out_of_order",
      subscription: { providerSubscriptionId: "sub_out_of_order", status: "active" },
      raw: { synthetic: true },
    })).status).toBe("processed");

    expect(await db.query.paymentSessions.findFirst({ where: eq(schema.paymentSessions.id, session!.id) }))
      .toMatchObject({ status: "paid", gatewayOrderId: "txn_out_of_order" });
    expect(await db.query.subscriptions.findFirst({ where: eq(schema.subscriptions.id, subscription!.id) }))
      .toMatchObject({ billingCycle: "yearly", currentPeriodEnd: new Date("2028-01-10T00:00:00Z") });
  });
});
