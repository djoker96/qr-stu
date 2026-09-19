import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import crypto from "node:crypto";
import { SePayAdapter } from "../src/payment/adapters/sepay.ts";
import { GatewayNotConfiguredError, InvalidSignatureError } from "../src/payment/gateway.ts";
import { buildPayContent } from "../src/payment/session.ts";

const ENV = {
  SEPAY_BANK_ACCOUNT: "0123456789",
  SEPAY_BANK_CODE: "Vietcombank",
  SEPAY_BANK_ACCOUNT_ID: "f9e8d7c6-b5a4-3210-fedc-ba0987654321",
  SEPAY_ACCOUNT_HOLDER: "TEST ACCOUNT",
  SEPAY_WEBHOOK_SECRET: "synthetic-webhook-secret",
  SEPAY_API_TOKEN: "synthetic-api-token",
  SEPAY_API_BASE_URL: "https://userapi.sepay.vn",
};
const savedEnv = Object.fromEntries(Object.keys(ENV).map(key => [key, process.env[key]]));
const originalFetch = globalThis.fetch;
const code = "QR0123456789ABCDEF0123456789ABCD";
const input = { workspaceId: "ws-1", amount: 149_000, currency: "VND" as const, orderId: "ord-1", payContent: code };
const payload = {
  id: 92704, gateway: "Vietcombank", transactionDate: "2026-09-19 11:08:33",
  accountNumber: ENV.SEPAY_BANK_ACCOUNT, code, content: `${code} chuyen tien`,
  transferType: "in", transferAmount: 149_000, referenceCode: "SYNTHETIC-REF",
};

function signed(body: unknown = payload, timestamp = String(Math.floor(Date.now() / 1000))) {
  const rawBody = JSON.stringify(body, null, 2);
  const signature = crypto.createHmac("sha256", ENV.SEPAY_WEBHOOK_SECRET).update(`${timestamp}.${rawBody}`).digest("hex");
  return { headers: { "X-SePay-Signature": `sha256=${signature}`, "X-SePay-Timestamp": timestamp }, body, rawBody };
}

beforeEach(() => { Object.assign(process.env, ENV); });
afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("SePay live bank transfer", () => {
  test("uses QR + 30 random uppercase characters without changing legacy codes", () => {
    const session = { ...input, gateway: "sepay" as const, planTier: "pro" as const, billingCycle: "monthly" as const };
    const first = buildPayContent(session);
    expect(first).toMatch(/^QR[A-F0-9]{30}$/);
    expect(buildPayContent(session)).not.toBe(first);
    expect(buildPayContent({ ...session, gateway: "momo" })).toBe("QRSAAS PRO ORD-1");
  });

  test("requires bank and webhook configuration before showing a QR", async () => {
    delete process.env.SEPAY_BANK_ACCOUNT;
    await expect(new SePayAdapter().createCheckout(input)).rejects.toBeInstanceOf(GatewayNotConfiguredError);
    process.env.SEPAY_BANK_ACCOUNT = ENV.SEPAY_BANK_ACCOUNT;
    delete process.env.SEPAY_WEBHOOK_SECRET;
    await expect(new SePayAdapter().createCheckout(input)).rejects.toBeInstanceOf(GatewayNotConfiguredError);
  });

  test("prefills exact final amount and code for all plan prices and proration", async () => {
    for (const amount of [149_000, 1_188_000, 229_000, 1_908_000, 80_000]) {
      const checkout = await new SePayAdapter().createCheckout({ ...input, amount });
      const url = new URL(checkout.qrImage!);
      expect(url.origin + url.pathname).toBe("https://vietqr.app/img");
      expect(Object.fromEntries(url.searchParams)).toMatchObject({ acc: ENV.SEPAY_BANK_ACCOUNT, bank: ENV.SEPAY_BANK_CODE, amount: String(amount), des: code });
      expect(checkout.checkoutType).toBe("qr");
      expect(checkout.gatewayOrderId).toBe(code);
      expect(checkout.qrPayload).toBe("");
      expect(checkout.formFields).toBeUndefined();
      expect(JSON.stringify(checkout)).not.toContain(ENV.SEPAY_WEBHOOK_SECRET);
    }
  });

  test("never creates a QR with zero, negative, fractional amounts or foreign currency", async () => {
    for (const amount of [0, -1, 1.5, NaN, Infinity]) {
      await expect(new SePayAdapter().createCheckout({ ...input, amount })).rejects.toThrow();
    }
    await expect(new SePayAdapter().createCheckout({ ...input, currency: "USD" })).rejects.toThrow();
  });

  test("verifies raw-body HMAC and maps the bank payment code and Vietnam time", () => {
    const event = new SePayAdapter().verifyWebhook(signed());
    expect(event).toMatchObject({ gateway: "sepay", eventId: "bank-92704", orderId: "", paymentCode: code, amount: 149_000, currency: "VND", success: true, providerTransactionId: "bank-92704" });
    expect(event.occurredAt?.toISOString()).toBe("2026-09-19T04:08:33.000Z");
  });

  test("rejects tampering, missing raw body, wrong signatures and stale/future timestamps", () => {
    const adapter = new SePayAdapter();
    const request = signed();
    for (const bad of [
      { ...request, rawBody: request.rawBody + " " },
      { ...request, rawBody: undefined },
      { ...request, headers: { ...request.headers, "X-SePay-Signature": "sha256=bad" } },
      signed(payload, String(Math.floor(Date.now() / 1000) - 301)),
      signed(payload, String(Math.floor(Date.now() / 1000) + 301)),
    ]) expect(() => adapter.verifyWebhook(bad)).toThrow(InvalidSignatureError);
  });

  test("ignores outgoing/wrong-account transfers and rejects malformed signed money", () => {
    const adapter = new SePayAdapter();
    expect(adapter.verifyWebhook(signed({ ...payload, transferType: "out" })).success).toBe(false);
    expect(adapter.verifyWebhook(signed({ ...payload, accountNumber: "OTHER" })).success).toBe(false);
    for (const transferAmount of [null, "149000", -1, 0, 1.5]) {
      expect(() => adapter.verifyWebhook(signed({ ...payload, transferAmount }))).toThrow();
    }
    expect(() => adapter.verifyWebhook(signed({ ...payload, id: 0 }))).toThrow();
  });

  test("falls back to one complete code in content, never a partial/ambiguous code", () => {
    const adapter = new SePayAdapter();
    expect(adapter.verifyWebhook(signed({ ...payload, code: null })).paymentCode).toBe(code);
    expect(adapter.verifyWebhook(signed({ ...payload, code: null, content: code + "A" })).paymentCode).toBeUndefined();
    expect(adapter.verifyWebhook(signed({ ...payload, code: null, content: `${code} QR${"A".repeat(30)}` })).paymentCode).toBeUndefined();
  });

  test("reconciles only exact incoming account/code/amount via live API v2", async () => {
    const transaction = { id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890", bank_account_id: ENV.SEPAY_BANK_ACCOUNT_ID, account_number: ENV.SEPAY_BANK_ACCOUNT, transfer_type: "in", amount_in: 149_000, amount_out: 0, code, transaction_date: "2026-09-19T11:08:33+07:00" };
    let rows: unknown[] = [transaction];
    globalThis.fetch = (async (raw: string | URL | Request, init?: RequestInit) => {
      const url = new URL(String(raw));
      expect(url.origin + url.pathname).toBe("https://userapi.sepay.vn/v2/transactions");
      expect(Object.fromEntries(url.searchParams)).toMatchObject({ q: code, bank_account_id: ENV.SEPAY_BANK_ACCOUNT_ID, transfer_type: "in", amount_in_min: "149000", amount_in_max: "149000", timestamp_format: "iso8601" });
      expect(new Headers(init?.headers).get("authorization")).toBe(`Bearer ${ENV.SEPAY_API_TOKEN}`);
      return Response.json({ status: "success", data: rows, meta: { pagination: { has_more: false } } });
    }) as typeof fetch;
    const adapter = new SePayAdapter();
    expect(await adapter.checkStatus(code, { amount: 149_000 })).toMatchObject({ status: "paid", amount: 149_000, currency: "VND", providerTransactionId: `api-${transaction.id}`, occurredAt: new Date(transaction.transaction_date) });
    for (const patch of [{ code: code + "A" }, { account_number: "OTHER" }, { bank_account_id: "OTHER" }, { amount_in: 1 }, { transfer_type: "out" }, { transaction_date: "bad" }]) {
      rows = [{ ...transaction, ...patch }];
      expect((await adapter.checkStatus(code, { amount: 149_000 })).status).not.toBe("paid");
    }
  });

  test("leaves API errors and incomplete pagination unknown, not unpaid", async () => {
    for (const response of [new Response(null, { status: 429 }), Response.json({}), Response.json({ status: "success", data: [], meta: { pagination: { has_more: true } } })]) {
      globalThis.fetch = (async () => response) as unknown as typeof fetch;
      expect(await new SePayAdapter().checkStatus(code, { amount: 149_000 })).toEqual({ status: "unknown" });
    }
  });
});
