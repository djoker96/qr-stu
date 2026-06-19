import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { prepareCheckout } from "../src/payment/checkout.ts";
import { ingestWebhook } from "../src/webhook/ingest.ts";
import type { WebhookEvent } from "../src/payment/gateway.ts";

const url = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });

async function reachable(): Promise<boolean> {
  try { await sql`select 1`; return true; } catch { return false; }
}
const HAS_DB = await reachable();
const d = HAS_DB ? describe : describe.skip;

let wsId: string;
let couponFixedId: string;
let couponPctId: string;
const now = new Date("2026-06-18T08:00:00Z");

beforeAll(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE coupon_uses, coupons, invoices, webhook_logs, payments, payment_sessions, subscriptions, workspaces, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ email: `coupon${Date.now()}@x.vn` }).returning();
  const [ws] = await db.insert(schema.workspaces).values({ name: "WS-Coupon", ownerId: u!.id }).returning();
  wsId = ws!.id;

  const [c1] = await db.insert(schema.coupons).values({
    code: "FIXED50K",
    discountType: "fixed",
    discountValue: 50_000,
    maxUses: 2,
  }).returning();
  couponFixedId = c1!.id;

  const [c2] = await db.insert(schema.coupons).values({
    code: "PCT20",
    discountType: "percent",
    discountValue: 20,
    maxUses: null,
  }).returning();
  couponPctId = c2!.id;
});

afterAll(async () => { await sql.end(); });

d("coupon checkout + ingest flow (real Postgres)", () => {
  test("prepareCheckout với FIXED50K: amount = 199_000 - 50_000 = 149_000", async () => {
    const r = await prepareCheckout(db, {
      workspaceId: wsId,
      planTier: "pro",
      billingCycle: "monthly",
      gateway: "vnpay",
      couponCode: "FIXED50K",
    }, now);
    expect(r.originalAmount).toBe(199_000);
    expect(r.discountAmount).toBe(50_000);
    expect(r.amount).toBe(149_000);
    expect(r.couponCode).toBe("FIXED50K");

    const sess = await db.query.paymentSessions.findFirst({
      where: eq(schema.paymentSessions.id, r.sessionId),
    });
    expect(sess?.amount).toBe(149_000);
    expect(sess?.discountAmount).toBe(50_000);
    expect(sess?.couponId).toBe(couponFixedId);
  });

  test("prepareCheckout với PCT20: amount = 199_000 - 39_800 = 159_200", async () => {
    const r = await prepareCheckout(db, {
      workspaceId: wsId,
      planTier: "pro",
      billingCycle: "monthly",
      gateway: "momo",
      couponCode: "PCT20",
    }, now);
    expect(r.discountAmount).toBe(39_800);
    expect(r.amount).toBe(159_200);
  });

  test("ingest với session có coupon: coupon_uses được tạo, usedCount tăng", async () => {
    const r = await prepareCheckout(db, {
      workspaceId: wsId,
      planTier: "pro",
      billingCycle: "monthly",
      gateway: "vnpay",
      couponCode: "FIXED50K",
    }, now);

    const ev: WebhookEvent = {
      gateway: "vnpay",
      eventId: `EVT-COUPON-${Date.now()}`,
      orderId: r.sessionId,
      amount: r.amount,
      success: true,
      raw: { ok: true },
    };
    const result = await ingestWebhook(db, ev);
    expect(result.status).toBe("processed");

    const uses = await db.select().from(schema.couponUses)
      .where(eq(schema.couponUses.couponId, couponFixedId));
    expect(uses.length).toBe(1);
    expect(uses[0]!.discountAmount).toBe(50_000);

    const coupon = await db.query.coupons.findFirst({
      where: eq(schema.coupons.id, couponFixedId),
    });
    expect(coupon?.usedCount).toBe(1);
  });

  test("coupon invalid code: checkout proceeds at full price (no discount)", async () => {
    const r = await prepareCheckout(db, {
      workspaceId: wsId,
      planTier: "pro",
      billingCycle: "monthly",
      gateway: "vnpay",
      couponCode: "NONEXISTENT",
    }, now);
    expect(r.discountAmount).toBe(0);
    expect(r.amount).toBe(199_000);
    expect(r.couponCode).toBeUndefined();
  });

  test("coupon exhausted (maxUses=2, used 2 times): checkout at full price", async () => {
    const r2 = await prepareCheckout(db, {
      workspaceId: wsId,
      planTier: "pro",
      billingCycle: "monthly",
      gateway: "momo",
      couponCode: "FIXED50K",
    }, now);
    const ev2: WebhookEvent = {
      gateway: "momo",
      eventId: `EVT-COUPON2-${Date.now()}`,
      orderId: r2.sessionId,
      amount: r2.amount,
      success: true,
      raw: {},
    };
    await ingestWebhook(db, ev2);

    const r3 = await prepareCheckout(db, {
      workspaceId: wsId,
      planTier: "pro",
      billingCycle: "monthly",
      gateway: "vnpay",
      couponCode: "FIXED50K",
    }, now);
    expect(r3.discountAmount).toBe(0);
    expect(r3.amount).toBe(199_000);
  });
});