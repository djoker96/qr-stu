import { afterEach, describe, expect, test } from "bun:test";
import crypto from "node:crypto";
import { PaddleAdapter } from "../src/payment/adapters/paddle.ts";
import { GatewayNotConfiguredError, InvalidSignatureError } from "../src/payment/gateway.ts";

const ENV = {
  PADDLE_API_KEY: "pdl_test_key",
  PADDLE_PRICE_PRO_MONTHLY: "pri_pro_monthly",
  PADDLE_PRICE_PRO_YEARLY: "pri_pro_yearly",
  PADDLE_PRICE_PREMIUM_MONTHLY: "pri_premium_monthly",
  PADDLE_PRICE_PREMIUM_YEARLY: "pri_premium_yearly",
  PADDLE_API_BASE: "https://sandbox-api.paddle.com",
  PADDLE_WEBHOOK_SECRET: "webhook-secret",
};

afterEach(() => {
  for (const key of Object.keys(ENV)) delete process.env[key];
});

describe("PaddleAdapter", () => {
  test("requires API credentials", async () => {
    const adapter = new PaddleAdapter();
    await expect(adapter.createCheckout({
      workspaceId: "ws-1", amount: 2_000, currency: "USD", orderId: "ord-1",
      payContent: "QRSAAS PRO ORD-1", planTier: "pro", billingCycle: "monthly",
    })).rejects.toBeInstanceOf(GatewayNotConfiguredError);
  });

  test("creates a server-side recurring transaction with custom data", async () => {
    Object.assign(process.env, ENV);
    const originalFetch = globalThis.fetch;
    let request: { url: string; init: RequestInit } | undefined;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      request = { url: String(url), init: init ?? {} };
      return new Response(JSON.stringify({ data: {
        id: "txn_01test",
        status: "ready",
        currency_code: "USD",
        checkout: { url: "https://checkout.example/txn" },
      } }), { status: 201 });
    }) as typeof fetch;
    try {
      const result = await new PaddleAdapter().createCheckout({
        workspaceId: "ws-1", amount: 2_000, currency: "USD", orderId: "ord-1",
        payContent: "QRSAAS PRO ORD-1", planTier: "pro", billingCycle: "monthly",
      });
      const body = JSON.parse(String(request?.init.body));
      expect(request?.url).toBe("https://sandbox-api.paddle.com/transactions");
      expect(request?.init.headers).toMatchObject({ Authorization: "Bearer pdl_test_key" });
      expect(body.items).toEqual([{ price_id: "pri_pro_monthly", quantity: 1 }]);
      expect(body.collection_mode).toBe("automatic");
      expect(body.custom_data).toMatchObject({ orderId: "ord-1", workspaceId: "ws-1" });
      expect(result.checkoutType).toBe("paddle");
      expect(result.providerTransactionId).toBe("txn_01test");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("uses the Premium Paddle price IDs", async () => {
    Object.assign(process.env, ENV);
    const originalFetch = globalThis.fetch;
    let body: { items?: unknown[] } = {};
    globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      body = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ data: { id: "txn_01premium", checkout: {} } }), { status: 201 });
    }) as typeof fetch;
    try {
      await new PaddleAdapter().createCheckout({
        workspaceId: "ws-1", amount: 900, currency: "USD", orderId: "ord-1",
        payContent: "QRSAAS PREMIUM ORD-1", planTier: "premium", billingCycle: "monthly",
      });
      expect(body.items).toEqual([{ price_id: "pri_premium_monthly", quantity: 1 }]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("previews and applies a monthly-to-yearly change on the existing subscription", async () => {
    Object.assign(process.env, ENV);
    const originalFetch = globalThis.fetch;
    const requests: Array<{ url: string; body: Record<string, unknown> }> = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      requests.push({ url: String(url), body: JSON.parse(String(init?.body)) });
      const preview = String(url).endsWith("/preview");
      return new Response(JSON.stringify({ data: {
        id: "sub_1",
        next_billed_at: "2028-01-10T00:00:00Z",
        immediate_transaction: {
          id: "txn_change",
          details: { totals: { subtotal: "7050", total: "7755", tax: "705" } },
        },
      } }), { status: 200 });
    }) as typeof fetch;
    try {
      const adapter = new PaddleAdapter();
      const preview = await adapter.previewSubscriptionChange("sub_1", "premium", "yearly");
      const result = await adapter.updateSubscription("sub_1", "premium", "yearly", {
        orderId: "ord-1",
        workspaceId: "ws-1",
      });

      expect(preview).toEqual({
        amount: 7050,
        tax: 705,
        total: 7755,
        currency: "USD",
        nextBilledAt: new Date("2028-01-10T00:00:00Z"),
        transactionId: "txn_change",
      });
      expect(requests[0]?.url).toEndWith("/subscriptions/sub_1/preview");
      expect(requests[1]?.url).toEndWith("/subscriptions/sub_1");
      for (const request of requests) {
        expect(request.body).toMatchObject({
          items: [{ price_id: "pri_premium_yearly", quantity: 1 }],
          proration_billing_mode: "prorated_immediately",
          on_payment_failure: "prevent_change",
        });
      }
      expect(requests[1]?.body.custom_data).toMatchObject({ orderId: "ord-1", workspaceId: "ws-1" });
      expect(result.gatewayOrderId).toBe("sub_1");
      expect(result.providerTransactionId).toBeUndefined();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("reconciles an ambiguous subscription update from its payment-session custom data", async () => {
    Object.assign(process.env, ENV);
    const originalFetch = globalThis.fetch;
    let requestedUrl = "";
    globalThis.fetch = (async (url: string | URL | Request) => {
      requestedUrl = String(url);
      return new Response(JSON.stringify({ data: [{
        id: "txn_change",
        status: "paid",
        currency_code: "USD",
        subscription_id: "sub_existing",
        billing_period: { ends_at: "2028-01-10T00:00:00Z" },
        billed_at: "2027-01-10T00:00:01Z",
        custom_data: { orderId: "session-1" },
        details: { totals: { subtotal: "7050" } },
      }] }), { status: 200 });
    }) as typeof fetch;
    try {
      const result = await new PaddleAdapter().checkStatus("sub_existing", { amount: 7_050, orderId: "session-1" });
      expect(requestedUrl).toContain("/transactions?subscription_id=sub_existing");
      expect(result).toEqual({
        status: "paid",
        amount: 7_050,
        currency: "USD",
        providerTransactionId: "txn_change",
        providerSubscriptionId: "sub_existing",
        currentPeriodEnd: new Date("2028-01-10T00:00:00Z"),
        occurredAt: new Date("2027-01-10T00:00:01Z"),
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("verifies Paddle raw-body HMAC signature", () => {
    Object.assign(process.env, ENV);
    const rawBody = JSON.stringify({
      event_id: "evt_1",
      event_type: "transaction.paid",
      occurred_at: new Date().toISOString(),
      data: {
        id: "txn_1",
        currency_code: "USD",
        custom_data: { orderId: "ord-1", workspaceId: "ws-1", planTier: "pro", billingCycle: "monthly" },
        details: { totals: { subtotal: "2000", total: "2200" } },
      },
    });
    const timestamp = Math.floor(Date.now() / 1000);
    const digest = crypto.createHmac("sha256", ENV.PADDLE_WEBHOOK_SECRET)
      .update(`${timestamp}:${rawBody}`).digest("hex");
    const event = new PaddleAdapter().verifyWebhook({
      headers: { "paddle-signature": `ts=${timestamp};h1=${digest}` },
      rawBody,
      body: JSON.parse(rawBody),
    });
    expect(event.eventId).toBe("evt_1");
    expect(event.orderId).toBe("ord-1");
    expect(event.amount).toBe(2_000);
    expect(event.currency).toBe("USD");
    expect(event.success).toBe(true);
    expect(event.eventType).toBe("transaction.paid");
  });

  test("rejects an invalid Paddle signature", () => {
    Object.assign(process.env, ENV);
    expect(() => new PaddleAdapter().verifyWebhook({
      headers: { "paddle-signature": "ts=1;h1=bad" }, rawBody: "{}", body: {},
      })).toThrow(InvalidSignatureError);
  });

  test("creates a hosted customer portal session", async () => {
    Object.assign(process.env, ENV);
    const originalFetch = globalThis.fetch;
    let request: { url: string; init: RequestInit } | undefined;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      request = { url: String(url), init: init ?? {} };
      return new Response(JSON.stringify({ data: { urls: { general: { overview: "https://paddle.example/portal" } } } }), { status: 201 });
    }) as typeof fetch;
    try {
      const url = await new PaddleAdapter().createCustomerPortalSession("ctm_1", "sub_1");
      expect(url).toBe("https://paddle.example/portal");
      expect(request?.url).toBe("https://sandbox-api.paddle.com/customers/ctm_1/portal-sessions");
      expect(JSON.parse(String(request?.init.body))).toEqual({ subscription_ids: ["sub_1"] });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
