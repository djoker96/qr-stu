import { test, expect, describe } from "bun:test";
import { MoMoAdapter } from "../src/payment/adapters/momo.ts";
import { GatewayNotConfiguredError, InvalidSignatureError } from "../src/payment/gateway.ts";

const ENV = {
  MOMO_PARTNER_CODE: "MOMO_TEST",
  MOMO_ACCESS_KEY: "F8BBA866EC74245C9DD8D333DCC5E18E",
  MOMO_SECRET_KEY: "K951B6PE1waDMi640xX8PD1m4M5Qe8D8",
  MOMO_RETURN_URL: "http://localhost:3000/billing/return",
  MOMO_IPN_URL: "http://localhost:3000/api/webhooks/momo",
};

describe("MoMoAdapter", () => {
  test("throw GatewayNotConfiguredError khi thiếu env", async () => {
    const orig = process.env.MOMO_PARTNER_CODE;
    delete process.env.MOMO_PARTNER_CODE;
    const adapter = new MoMoAdapter();
    await expect(adapter.createCheckout({
      workspaceId: "ws1", amount: 199000, orderId: "ord-1",
      payContent: "TEST", returnUrl: "http://x",
    })).rejects.toBeInstanceOf(GatewayNotConfiguredError);
    process.env.MOMO_PARTNER_CODE = orig;
  });

  test("createCheckout build body + signature đúng, parse response", async () => {
    Object.assign(process.env, ENV);
    const origFetch = globalThis.fetch;
    let capturedBody: any;
    globalThis.fetch = (async (_url: string, opts: any) => {
      capturedBody = JSON.parse(opts.body);
      return new Response(JSON.stringify({
        orderId: capturedBody.orderId,
        qrImage: "https://test-payment.momo.vn/qr/test.png",
        payUrl: "https://test-payment.momo.vn/pay/test",
        resultCode: 0,
      }), { status: 200 });
    }) as any;
    const adapter = new MoMoAdapter();
    const result = await adapter.createCheckout({
      workspaceId: "ws1", amount: 199000, orderId: "ord-1",
      payContent: "Nang Pro", returnUrl: "http://localhost:3000/billing/return",
    });
    expect(result.gatewayOrderId).toBe("ord-1");
    expect(result.qrPayload).toContain("qrImage");
    expect(result.expiresAt).toBeInstanceOf(Date);
    // Verify signature present in request body
    expect(capturedBody.signature).toBeTruthy();
    expect(capturedBody.signature).toMatch(/^[a-f0-9]{64}$/);  // HMAC-SHA256 hex
    globalThis.fetch = origFetch;
  });

  test("createCheckout throw khi resultCode != 0", async () => {
    Object.assign(process.env, ENV);
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({
      resultCode: 100,
      message: "Invalid",
    }), { status: 200 })) as any;
    const adapter = new MoMoAdapter();
    await expect(adapter.createCheckout({
      workspaceId: "ws1", amount: 199000, orderId: "ord-1",
      payContent: "TEST", returnUrl: "http://x",
    })).rejects.toThrow();
    globalThis.fetch = origFetch;
  });

  test("verifyWebhook reject sai chữ ký", () => {
    Object.assign(process.env, ENV);
    const adapter = new MoMoAdapter();
    expect(() => adapter.verifyWebhook({
      headers: {},
      body: {
        orderId: "ord-1",
        amount: 199000,
        resultCode: 0,
        signature: "invalid_signature",
      },
    })).toThrow(InvalidSignatureError);
  });

  test("checkStatus trả paid khi resultCode=0", async () => {
    Object.assign(process.env, ENV);
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({
      resultCode: 0,
      message: "Successful",
    }), { status: 200 })) as any;
    const adapter = new MoMoAdapter();
    const result = await adapter.checkStatus("ord-1");
    expect(result.status).toBe("paid");
    globalThis.fetch = origFetch;
  });

  test("checkStatus trả pending khi resultCode != 0", async () => {
    Object.assign(process.env, ENV);
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({
      resultCode: 9000,
      message: "Transaction in progress",
    }), { status: 200 })) as any;
    const adapter = new MoMoAdapter();
    const result = await adapter.checkStatus("ord-1");
    expect(result.status).toBe("pending");
    globalThis.fetch = origFetch;
  });
});
