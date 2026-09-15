import { afterEach, describe, expect, test } from "bun:test";
import crypto from "node:crypto";
import { SePayAdapter } from "../src/payment/adapters/sepay.ts";
import { GatewayNotConfiguredError, InvalidSignatureError } from "../src/payment/gateway.ts";

const ENV = {
  SEPAY_MERCHANT: "MERCHANT_TEST",
  SEPAY_SECRET_KEY: "sepay-test-secret",
  SEPAY_IPN_SECRET: "ipn-test-secret",
  SEPAY_CHECKOUT_URL: "https://pay.sepay.vn/v1/checkout/init",
  SEPAY_API_BASE: "https://pgapi-sandbox.sepay.vn",
};

afterEach(() => {
  for (const key of Object.keys(ENV)) delete process.env[key];
});

describe("SePayAdapter", () => {
  test("requires merchant credentials", async () => {
    const adapter = new SePayAdapter();
    await expect(adapter.createCheckout({
      workspaceId: "ws-1",
      amount: 199_000,
      currency: "VND",
      orderId: "ord-1",
      payContent: "QRSAAS PRO ORD-1",
    })).rejects.toBeInstanceOf(GatewayNotConfiguredError);
  });

  test("creates an ordered, signed hosted form for VND", async () => {
    Object.assign(process.env, ENV);
    const result = await new SePayAdapter().createCheckout({
      workspaceId: "ws-1",
      amount: 199_000,
      currency: "VND",
      orderId: "ord-1",
      payContent: "QRSAAS PRO ORD-1",
      returnUrl: "https://app.example/billing/return",
    });

    expect(result.checkoutType).toBe("form_post");
    expect(result.formAction).toBe(ENV.SEPAY_CHECKOUT_URL);
    expect(result.formFields?.currency).toBe("VND");
    expect(result.formFields?.order_amount).toBe("199000");
    expect(result.formFields?.signature).toBeTruthy();
    const signed = [
      "order_amount=199000",
      "merchant=MERCHANT_TEST",
      "currency=VND",
      "operation=PURCHASE",
      "order_description=QRSAAS PRO ORD-1",
      "order_invoice_number=ord-1",
      "payment_method=BANK_TRANSFER",
      "success_url=https://app.example/billing/return",
      "error_url=https://app.example/billing/return",
      "cancel_url=https://app.example/billing/return",
    ].join(",");
    const expected = crypto.createHmac("sha256", ENV.SEPAY_SECRET_KEY).update(signed).digest("base64");
    expect(result.formFields?.signature).toBe(expected);
    expect(result.qrPayload).toBe("");
  });

  test("verifies IPN secret and maps the captured transaction", () => {
    Object.assign(process.env, ENV);
    const body = {
      timestamp: Math.floor(Date.now() / 1000),
      notification_type: "ORDER_PAID",
      order: { id: "order-uuid", order_id: "ord-1", order_currency: "VND", order_amount: "199000.00", order_invoice_number: "ord-1" },
      transaction: { id: "txn-1", transaction_id: "bank-1", transaction_status: "APPROVED", transaction_amount: "199000", transaction_currency: "VND" },
    };
    const event = new SePayAdapter().verifyWebhook({
      headers: { "x-secret-key": ENV.SEPAY_IPN_SECRET },
      body,
    });
    expect(event.eventId).toBe("txn-1");
    expect(event.orderId).toBe("ord-1");
    expect(event.amount).toBe(199_000);
    expect(event.currency).toBe("VND");
    expect(event.success).toBe(true);
  });

  test("rejects an IPN with a wrong secret", () => {
    Object.assign(process.env, ENV);
    expect(() => new SePayAdapter().verifyWebhook({ headers: { "x-secret-key": "wrong" }, body: {} }))
      .toThrow(InvalidSignatureError);
  });

  test("reconciles against SePay order status and exact amount", async () => {
    Object.assign(process.env, ENV);
    const originalFetch = globalThis.fetch;
    const calls: string[] = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push(String(url));
      if (String(url).includes("/detail/")) return new Response(null, { status: 404 });
      return new Response(JSON.stringify({ data: [{
        order_id: "SEPAY-1",
        order_invoice_number: "ord-1",
        order_status: "CAPTURED",
        order_amount: "199000.00",
        order_currency: "VND",
        transactions: [{ id: "txn-1", transaction_id: "bank-1", transaction_status: "APPROVED" }],
      }] }), { status: 200 });
    }) as typeof fetch;
    try {
      const result = await new SePayAdapter().checkStatus("ord-1");
      expect(result).toEqual({ status: "paid", amount: 199_000, currency: "VND", providerTransactionId: "bank-1" });
      expect(calls[0]).toBe("https://pgapi-sandbox.sepay.vn/v1/order/detail/ord-1");
      expect(calls[1]).toContain("https://pgapi-sandbox.sepay.vn/v1/order?");
      expect(calls[1]).toContain("q=ord-1");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
