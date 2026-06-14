import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { prepareCheckout, NotCheckoutableError } from "../src/payment/checkout.ts";
import { ingestWebhook } from "../src/webhook/ingest.ts";
import { createInvoice, invoiceNumber } from "../src/invoice/generate.ts";

const url = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });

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

let wsId: string;
const now = new Date("2026-06-14T08:00:00Z");

beforeAll(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE invoices, webhook_logs, payments, payment_sessions, subscriptions, workspaces, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ email: `c${Date.now()}@x.vn` }).returning();
  const [ws] = await db.insert(schema.workspaces).values({ name: "WS", ownerId: u!.id }).returning();
  wsId = ws!.id;
});

afterAll(async () => {
  await sql.end();
});

d("checkout + invoice (Task 11+12 service, real Postgres)", () => {
  test("prepareCheckout tạo session pro/monthly, amount 199k, TTL 10'", async () => {
    const r = await prepareCheckout(db, { workspaceId: wsId, planTier: "pro", billingCycle: "monthly", gateway: "vnpay" }, now);
    expect(r.amount).toBe(199_000);
    expect(r.expiresAt.getTime() - now.getTime()).toBe(10 * 60_000);
    expect(r.payContent).toContain("PRO");
    expect(r.qrPayload).toContain("199000");
    const sess = await db.query.paymentSessions.findFirst({ where: eq(schema.paymentSessions.id, r.sessionId) });
    expect(sess?.status).toBe("pending");
  });

  test("free/enterprise -> NotCheckoutableError", async () => {
    await expect(
      prepareCheckout(db, { workspaceId: wsId, planTier: "free", billingCycle: "monthly", gateway: "momo" }, now),
    ).rejects.toBeInstanceOf(NotCheckoutableError);
    await expect(
      prepareCheckout(db, { workspaceId: wsId, planTier: "enterprise", billingCycle: "monthly", gateway: "momo" }, now),
    ).rejects.toBeInstanceOf(NotCheckoutableError);
  });

  test("checkout -> pay (ingest) -> invoice end-to-end", async () => {
    const co = await prepareCheckout(db, { workspaceId: wsId, planTier: "business", billingCycle: "monthly", gateway: "momo" }, now);
    const ing = await ingestWebhook(db, {
      gateway: "momo",
      eventId: `EVT-${co.sessionId}`,
      orderId: co.sessionId,
      amount: co.amount,
      success: true,
      raw: {},
    });
    expect(ing.status).toBe("processed");
    if (ing.status !== "processed") return;

    const inv = await createInvoice(db, ing.paymentId, { companyName: "ACME", taxCode: "0312345678" }, now);
    expect(inv.amount).toBe(599_000);
    expect(inv.number).toBe(invoiceNumber(now, ing.paymentId));
    expect(inv.number).toStartWith("INV-202606-");
    expect(inv.taxInfo.taxCode).toBe("0312345678");
  });
});
