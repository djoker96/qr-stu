import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import crypto from "node:crypto";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { and, eq, sql as query } from "drizzle-orm";
import { schema } from "@qr/db";
import { lockCheckoutWorkspace, prepareCheckout } from "../src/payment/checkout.ts";
import { ingestWebhook } from "../src/webhook/ingest.ts";
import { SePayAdapter } from "../src/payment/adapters/sepay.ts";
import type { WebhookEvent } from "../src/payment/gateway.ts";
import { quoteCheckout } from "../src/subscription/quote.ts";

// Explicit test DB only. Never connect to DATABASE_URL or an implicit default.
const url = process.env.TEST_DATABASE_URL;
const sql = postgres(url || "postgres://unused:unused@127.0.0.1:1/unused", { max: 5 });
const db = drizzle(sql, { schema });
const suite = url ? describe : describe.skip;
const env = { SEPAY_BANK_ACCOUNT: "0123456789", SEPAY_BANK_CODE: "VCB", SEPAY_WEBHOOK_SECRET: "synthetic-flow-secret" };
const saved = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
let userId: string;

beforeAll(async () => {
  if (!url) return;
  Object.assign(process.env, env);
  const [user] = await db.insert(schema.users).values({ email: `sepay-${crypto.randomUUID()}@example.test` }).returning();
  userId = user!.id;
});
afterAll(async () => {
  // Test records live only in the explicitly provided, disposable test DB.
  await sql.end();
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

async function checkout(tier: "pro" | "premium" = "pro", cycle: "monthly" | "yearly" = "monthly", creditApplied = 0) {
  const [ws] = await db.insert(schema.workspaces).values({ name: "SePay integration", ownerId: userId }).returning();
  return prepareCheckout(db, { workspaceId: ws!.id, gateway: "sepay", planTier: tier, billingCycle: cycle, creditApplied, billingCountry: "VN", enforceRouting: true }, new Date());
}

function event(session: Awaited<ReturnType<typeof checkout>>, overrides: Partial<WebhookEvent> = {}): WebhookEvent {
  return { gateway: "sepay", eventId: crypto.randomUUID(), orderId: "", paymentCode: session.payContent, amount: session.amount, currency: "VND", success: true, providerTransactionId: crypto.randomUUID(), occurredAt: new Date(), raw: { synthetic: true }, ...overrides };
}

suite("SePay QR → verified webhook → subscription/invoice", () => {
  test("stores exact catalog/prorated amounts and renders matching QR for each plan", async () => {
    for (const [tier, cycle, amount] of [["pro", "monthly", 149000], ["pro", "yearly", 1188000], ["premium", "monthly", 229000], ["premium", "yearly", 1908000]] as const) {
      const session = await checkout(tier, cycle, 1000);
      const stored = await db.query.paymentSessions.findFirst({ where: eq(schema.paymentSessions.id, session.sessionId) });
      expect(stored?.amount).toBe(amount - 1000);
      expect(stored?.payContent).toBe(session.payContent);
      expect(new URL(session.qrImage!).searchParams.get("amount")).toBe(String(amount - 1000));
    }
  });

  test("processes a real-shaped signed bank webhook and activates the selected plan", async () => {
    const session = await checkout("premium", "yearly");
    const timestamp = String(Math.floor(Date.now() / 1000));
    const rawBody = JSON.stringify({ id: crypto.randomInt(1, 1_000_000_000), transactionDate: new Date().toISOString(), accountNumber: env.SEPAY_BANK_ACCOUNT, transferType: "in", transferAmount: session.amount, code: session.payContent });
    const signature = crypto.createHmac("sha256", env.SEPAY_WEBHOOK_SECRET).update(`${timestamp}.${rawBody}`).digest("hex");
    const verified = new SePayAdapter().verifyWebhook({ body: null, rawBody, headers: { "x-sepay-signature": `sha256=${signature}`, "x-sepay-timestamp": timestamp } });
    expect((await ingestWebhook(db, verified)).status).toBe("processed");
    expect((await ingestWebhook(db, verified)).status).toBe("duplicate");
    const stored = await db.query.paymentSessions.findFirst({ where: eq(schema.paymentSessions.id, session.sessionId) });
    const sub = await db.query.subscriptions.findFirst({ where: eq(schema.subscriptions.workspaceId, stored!.workspaceId) });
    expect(stored?.status).toBe("paid");
    expect(sub).toMatchObject({ planTier: "premium", billingCycle: "yearly", status: "active", currency: "VND" });
    const payments = await db.select().from(schema.payments).where(eq(schema.payments.sessionId, session.sessionId));
    expect(payments).toHaveLength(1);
    expect(await db.query.invoices.findFirst({ where: eq(schema.invoices.paymentId, payments[0]!.id) })).toBeDefined();
  });

  test("starts a changed yearly cycle at payment time after unused monthly time was credited", async () => {
    const [ws] = await db.insert(schema.workspaces).values({ name: "Cycle change", ownerId: userId }).returning();
    const paidAt = new Date("2027-01-10T00:00:00Z");
    const [subscription] = await db.insert(schema.subscriptions).values({
      workspaceId: ws!.id,
      planTier: "premium",
      billingCycle: "monthly",
      currency: "VND",
      paymentProvider: "sepay",
      status: "active",
      currentPeriodEnd: new Date("2027-01-17T00:00:00Z"),
    }).returning();
    const session = await prepareCheckout(db, {
      workspaceId: ws!.id,
      gateway: "sepay",
      planTier: "premium",
      billingCycle: "yearly",
      creditApplied: 53_433,
      subscriptionId: subscription!.id,
      billingCountry: "VN",
      enforceRouting: true,
    }, paidAt);

    expect((await ingestWebhook(db, event(session, { occurredAt: paidAt }))).status).toBe("processed");
    const updated = await db.query.subscriptions.findFirst({ where: eq(schema.subscriptions.id, subscription!.id) });
    expect(updated?.currentPeriodEnd).toEqual(new Date("2028-01-10T00:00:00Z"));
  });

  test("does not reuse proration credit across concurrent SePay sessions", async () => {
    const [ws] = await db.insert(schema.workspaces).values({ name: "Concurrent change", ownerId: userId }).returning();
    const now = new Date();
    const [subscription] = await db.insert(schema.subscriptions).values({
      workspaceId: ws!.id,
      planTier: "pro",
      billingCycle: "monthly",
      currency: "VND",
      paymentProvider: "sepay",
      status: "active",
      currentPeriodEnd: new Date(now.getTime() + 15 * 86_400_000),
    }).returning();

    const issueCheckout = () => db.transaction(async (tx) => {
      await lockCheckoutWorkspace(tx, ws!.id);
      const current = await tx.query.subscriptions.findFirst({
        where: eq(schema.subscriptions.id, subscription!.id),
      });
      const quote = quoteCheckout({
        now,
        currency: "VND",
        targetTier: "premium",
        targetCycle: "monthly",
        current: {
          tier: current!.planTier,
          cycle: "monthly",
          currency: current!.currency,
          periodEnd: current!.currentPeriodEnd,
        },
      });
      return prepareCheckout(tx, {
        workspaceId: ws!.id,
        gateway: "sepay",
        planTier: "premium",
        billingCycle: "monthly",
        subscriptionId: subscription!.id,
        creditApplied: quote.creditApplied,
        billingCountry: "VN",
        enforceRouting: true,
      }, now);
    });

    const sessions = await Promise.all([issueCheckout(), issueCheckout()]);
    const stored = await db.select().from(schema.paymentSessions).where(and(
      eq(schema.paymentSessions.workspaceId, ws!.id),
      eq(schema.paymentSessions.gateway, "sepay"),
    ));
    expect(stored.filter(session => session.status === "pending")).toHaveLength(1);
    expect(stored.filter(session => session.status === "expired")).toHaveLength(1);

    await expect((async () => {
      await db.insert(schema.paymentSessions).values({
        workspaceId: ws!.id,
        gateway: "sepay",
        planTier: "premium",
        billingCycle: "monthly",
        amount: 1,
        payContent: "PENDING BACKSTOP",
        expiresAt: new Date(now.getTime() + 60_000),
      });
    })()).rejects.toThrow();

    const pending = sessions.find(candidate => stored.find(row => row.id === candidate.sessionId)?.status === "pending")!;
    const superseded = sessions.find(candidate => candidate.sessionId !== pending.sessionId)!;
    expect(await ingestWebhook(db, event(superseded))).toEqual({ status: "refund_required", reason: "session_expired" });
    expect((await ingestWebhook(db, event(pending))).status).toBe("processed");

    const current = await db.query.subscriptions.findFirst({ where: eq(schema.subscriptions.id, subscription!.id) });
    const renewal = quoteCheckout({
      now: new Date(),
      currency: "VND",
      targetTier: "premium",
      targetCycle: "monthly",
      current: {
        tier: current!.planTier,
        cycle: "monthly",
        currency: current!.currency,
        periodEnd: current!.currentPeriodEnd,
      },
    });
    expect(renewal.creditApplied).toBe(0);
    expect(renewal.amountDue).toBe(229_000);
  });

  test("quotes after an in-flight SePay payment commits its subscription change", async () => {
    const [ws] = await db.insert(schema.workspaces).values({ name: "Payment lock", ownerId: userId }).returning();
    const now = new Date();
    const [subscription] = await db.insert(schema.subscriptions).values({
      workspaceId: ws!.id,
      planTier: "pro",
      billingCycle: "monthly",
      currency: "VND",
      paymentProvider: "sepay",
      status: "active",
      currentPeriodEnd: new Date(now.getTime() + 15 * 86_400_000),
    }).returning();
    const session = await prepareCheckout(db, {
      workspaceId: ws!.id,
      gateway: "sepay",
      planTier: "premium",
      billingCycle: "monthly",
      subscriptionId: subscription!.id,
      creditApplied: 74_500,
      billingCountry: "VN",
      enforceRouting: true,
    }, now);

    let paymentApplied!: () => void;
    let releasePayment!: () => void;
    const applied = new Promise<void>(resolve => { paymentApplied = resolve; });
    const release = new Promise<void>(resolve => { releasePayment = resolve; });
    const payment = db.transaction(async (tx) => {
      const result = await ingestWebhook(tx, event(session));
      paymentApplied();
      await release;
      return result;
    });
    await applied;

    let checkoutStarted!: () => void;
    const started = new Promise<void>(resolve => { checkoutStarted = resolve; });
    const nextQuote = db.transaction(async (tx) => {
      checkoutStarted();
      await lockCheckoutWorkspace(tx, ws!.id);
      const current = await tx.query.subscriptions.findFirst({
        where: eq(schema.subscriptions.id, subscription!.id),
      });
      return quoteCheckout({
        now: new Date(),
        currency: "VND",
        targetTier: "premium",
        targetCycle: "monthly",
        current: {
          tier: current!.planTier,
          cycle: "monthly",
          currency: current!.currency,
          periodEnd: current!.currentPeriodEnd,
        },
      });
    });

    await started;
    releasePayment();
    expect((await payment).status).toBe("processed");
    expect(await nextQuote).toMatchObject({ operation: "renewal", creditApplied: 0, amountDue: 229_000 });
  });

  test("rejects a stale discounted session written after its source subscription changed", async () => {
    const [ws] = await db.insert(schema.workspaces).values({ name: "Stale credit", ownerId: userId }).returning();
    const now = new Date();
    const periodEnd = new Date(now.getTime() + 30 * 86_400_000);
    const [subscription] = await db.insert(schema.subscriptions).values({
      workspaceId: ws!.id,
      planTier: "premium",
      billingCycle: "monthly",
      currency: "VND",
      paymentProvider: "sepay",
      status: "active",
      currentPeriodEnd: periodEnd,
      updatedAt: new Date(now.getTime() - 1_000),
    }).returning();
    const stale = await prepareCheckout(db, {
      workspaceId: ws!.id,
      gateway: "sepay",
      planTier: "premium",
      billingCycle: "monthly",
      subscriptionId: subscription!.id,
      creditApplied: 74_500,
      billingCountry: "VN",
      enforceRouting: true,
    }, now);

    expect(await ingestWebhook(db, event(stale))).toEqual({
      status: "refund_required",
      reason: "session_credit_stale",
    });
    expect((await db.query.subscriptions.findFirst({
      where: eq(schema.subscriptions.id, subscription!.id),
    }))?.currentPeriodEnd).toEqual(periodEnd);
    expect(await db.select().from(schema.payments).where(eq(schema.payments.sessionId, stale.sessionId))).toHaveLength(0);
  });

  test("webhook + API reconciliation racing grant only one payment/invoice/period", async () => {
    const session = await checkout();
    const results = await Promise.all([
      ingestWebhook(db, event(session, { providerTransactionId: `bank-${crypto.randomUUID()}` })),
      ingestWebhook(db, event(session, { orderId: session.sessionId, providerTransactionId: `api-${crypto.randomUUID()}` })),
    ]);
    expect(results.map(r => r.status).sort()).toEqual(["duplicate", "processed"]);
    expect(await db.select().from(schema.payments).where(eq(schema.payments.sessionId, session.sessionId))).toHaveLength(1);
  });

  test("does not activate wrong amount, missing code, superseded or late transfers", async () => {
    const session = await checkout();
    for (const [patch, reason] of [
      [{ amount: 1 }, "amount_mismatch"],
      [{ paymentCode: undefined, orderId: session.sessionId }, "payment_code_missing"],
      [{ occurredAt: new Date(session.expiresAt.getTime() + 1000) }, "payment_outside_session"],
    ] as const) {
      expect(await ingestWebhook(db, event(session, patch))).toEqual({ status: "refund_required", reason });
    }
    await db.update(schema.paymentSessions).set({ status: "expired" }).where(eq(schema.paymentSessions.id, session.sessionId));
    expect(await ingestWebhook(db, event(session))).toEqual({ status: "refund_required", reason: "session_expired" });
    expect(await db.select().from(schema.payments).where(eq(schema.payments.sessionId, session.sessionId))).toHaveLength(0);
  });

  test("rolls back the log/payment/session when invoice persistence fails, then retries safely", async () => {
    const session = await checkout();
    const verified = event(session);
    // Scoped trigger affects only this session's invoice in the isolated test DB.
    await sql`CREATE OR REPLACE FUNCTION sepay_test_fail_invoice() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF EXISTS (SELECT 1 FROM payments WHERE id = NEW.payment_id AND session_id = current_setting('sepay.test_fail_session', true)::uuid) THEN RAISE EXCEPTION 'synthetic invoice failure'; END IF; RETURN NEW; END $$`;
    // Transaction-local setting avoids affecting concurrent connections.
    await sql`CREATE TRIGGER sepay_test_invoice BEFORE INSERT ON invoices FOR EACH ROW EXECUTE FUNCTION sepay_test_fail_invoice()`;
    try {
      await expect(db.transaction(async tx => {
        await tx.execute(query`SELECT set_config('sepay.test_fail_session', ${session.sessionId}, true)`);
        return ingestWebhook(tx, verified);
      })).rejects.toMatchObject({ cause: expect.objectContaining({ message: "synthetic invoice failure" }) });
    } finally {
      await sql`DROP TRIGGER sepay_test_invoice ON invoices`;
      await sql`DROP FUNCTION sepay_test_fail_invoice()`;
    }
    expect(await db.query.webhookLogs.findFirst({ where: eq(schema.webhookLogs.eventId, verified.eventId) })).toBeUndefined();
    expect((await db.query.paymentSessions.findFirst({ where: eq(schema.paymentSessions.id, session.sessionId) }))?.status).toBe("pending");
    expect((await ingestWebhook(db, verified)).status).toBe("processed");
  });
});
