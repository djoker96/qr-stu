import { test, expect, describe } from "bun:test";
import { ZaloPayAdapter } from "../src/payment/adapters/zalopay.ts";
import { GatewayNotConfiguredError, InvalidSignatureError } from "../src/payment/gateway.ts";

const ENV = {
  ZALOPAY_APP_ID: "553",
  ZALOPAY_KEY1: "9phuAOAnhan2OTwIvU3ZuhKPhRLgc3GG",
  ZALOPAY_KEY2: "Iyz2gZ5I8U3CftRy0Pb1A2f9dX5d3q2p",
  ZALOPAY_RETURN_URL: "http://localhost:3000/billing/return",
};

describe("ZaloPayAdapter", () => {
  test("throw GatewayNotConfiguredError khi thiếu env", async () => {
    delete process.env.ZALOPAY_APP_ID;
    const adapter = new ZaloPayAdapter();
    await expect(adapter.createCheckout({
      workspaceId: "ws1", amount: 199000, orderId: "ord-1",
      payContent: "TEST", returnUrl: "http://x",
    })).rejects.toBeInstanceOf(GatewayNotConfiguredError);
    Object.assign(process.env, ENV);
  });

  test("createCheckout build body + mac đúng, parse response", async () => {
    Object.assign(process.env, ENV);
    const origFetch = globalThis.fetch;
    let capturedBody: any;
    globalThis.fetch = (async (_url: string, opts: any) => {
      capturedBody = JSON.parse(opts.body);
      return new Response(JSON.stringify({
        app_trans_id: capturedBody.app_trans_id,
        return_code: 1,
        order_url: "https://sb-openapi.zalopay.vn/order/test.png",
        qr_code: "00020101021226...",
      }), { status: 200 });
    }) as any;
    const adapter = new ZaloPayAdapter();
    const result = await adapter.createCheckout({
      workspaceId: "ws1", amount: 199000, orderId: "ord-1",
      payContent: "Nang Pro", returnUrl: "http://localhost:3000/billing/return",
    });
    expect(result.gatewayOrderId).toBe("ord-1");
    expect(result.qrPayload).toContain("qr_code");
    expect(result.expiresAt).toBeInstanceOf(Date);
    // Verify mac present (HMAC-SHA256 hex)
    expect(capturedBody.mac).toBeTruthy();
    expect(capturedBody.mac).toMatch(/^[a-f0-9]{64}$/);
    globalThis.fetch = origFetch;
  });

  test("createCheckout throw khi return_code != 1", async () => {
    Object.assign(process.env, ENV);
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({
      return_code: 2,
      return_message: "Invalid params",
    }), { status: 200 })) as any;
    const adapter = new ZaloPayAdapter();
    await expect(adapter.createCheckout({
      workspaceId: "ws1", amount: 199000, orderId: "ord-1",
      payContent: "TEST", returnUrl: "http://x",
    })).rejects.toThrow();
    globalThis.fetch = origFetch;
  });

  test("verifyWebhook reject sai mac", () => {
    Object.assign(process.env, ENV);
    const adapter = new ZaloPayAdapter();
    expect(() => adapter.verifyWebhook({
      headers: {},
      body: {
        app_id: 553,
        app_trans_id: "ord-1",
        amount: 199000,
        mac: "invalid_mac",
        data: "test",
      },
    })).toThrow(InvalidSignatureError);
  });

  test("checkStatus trả paid khi return_code=1", async () => {
    Object.assign(process.env, ENV);
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({
      return_code: 1,
    }), { status: 200 })) as any;
    const adapter = new ZaloPayAdapter();
    const result = await adapter.checkStatus("ord-1");
    expect(result.status).toBe("paid");
    globalThis.fetch = origFetch;
  });

  test("checkStatus trả pending khi return_code != 1", async () => {
    Object.assign(process.env, ENV);
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({
      return_code: 3,
    }), { status: 200 })) as any;
    const adapter = new ZaloPayAdapter();
    const result = await adapter.checkStatus("ord-1");
    expect(result.status).toBe("pending");
    globalThis.fetch = origFetch;
  });
});
