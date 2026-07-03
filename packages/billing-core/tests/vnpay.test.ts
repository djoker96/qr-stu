import { test, expect, describe } from "bun:test";
import { VnPayAdapter } from "../src/payment/adapters/vnpay.ts";
import { GatewayNotConfiguredError, InvalidSignatureError } from "../src/payment/gateway.ts";

const ENV = {
  VNPAY_TMN_CODE: "TESTCODE",
  VNPAY_HASH_SECRET: "TESTSECRET1234567890123456789012",
  VNPAY_ENDPOINT: "https://sandbox.vnpayment.vn",
  VNPAY_RETURN_URL: "http://localhost:3000/billing/return",
};

describe("VnPayAdapter", () => {
  describe("createCheckout", () => {
    test("throw GatewayNotConfiguredError khi thiếu env", async () => {
      const orig = process.env.VNPAY_TMN_CODE;
      delete process.env.VNPAY_TMN_CODE;
      const adapter = new VnPayAdapter();
      await expect(adapter.createCheckout({
        workspaceId: "ws1", amount: 199000, orderId: "ord-1",
        payContent: "TEST", returnUrl: "http://x",
      })).rejects.toBeInstanceOf(GatewayNotConfiguredError);
      process.env.VNPAY_TMN_CODE = orig;
    });

    test("build CheckoutSession đúng với HMAC-SHA512", async () => {
      Object.assign(process.env, ENV);
      const adapter = new VnPayAdapter();
      const result = await adapter.createCheckout({
        workspaceId: "ws1", amount: 199000, orderId: "ord-1",
        payContent: "TEST ord-1", returnUrl: "http://localhost:3000/billing/return",
      });
      expect(result.payContent).toBe("TEST ord-1");
      expect(result.qrPayload).toContain("vnp_TmnCode=TESTCODE");
      expect(result.qrPayload).toContain("vnp_Amount=19900000");
      expect(result.qrPayload).toContain("vnp_SecureHash=");
      expect(result.gatewayOrderId).toBe("ord-1");
      expect(result.expiresAt).toBeInstanceOf(Date);
    });
  });

  describe("verifyWebhook", () => {
    test("reject khi vnp_SecureHash sai", () => {
      Object.assign(process.env, ENV);
      const adapter = new VnPayAdapter();
      expect(() => adapter.verifyWebhook({
        headers: {},
        body: {
          vnp_TmnCode: "TESTCODE",
          vnp_Amount: "19900000",
          vnp_TxnRef: "ord-1",
          vnp_ResponseCode: "00",
          vnp_OrderInfo: "test",
          vnp_SecureHash: "invalid_hash",
        },
      })).toThrow(InvalidSignatureError);
    });

    test("trả về WebhookEvent đúng khi chữ ký hợp lệ", () => {
      Object.assign(process.env, ENV);
      const adapter = new VnPayAdapter();
      // Build a valid signature from the body
      const body: Record<string, string> = {
        vnp_TmnCode: "TESTCODE",
        vnp_Amount: "19900000",
        vnp_TxnRef: "ord-1",
        vnp_ResponseCode: "00",
        vnp_OrderInfo: "test",
        vnp_TransactionDate: "20260703000000",
      };
      const sortedKeys = Object.keys(body).filter(k => k !== "vnp_SecureHash").sort();
      const signData = sortedKeys.map(k => `${k}=${body[k]}`).join("&");
      // Bun has crypto globally
      const crypto = require("node:crypto");
      const hash = crypto.createHmac("sha512", ENV.VNPAY_HASH_SECRET).update(signData).digest("hex");
      body.vnp_SecureHash = hash;
      const event = adapter.verifyWebhook({ headers: {}, body });
      expect(event.orderId).toBe("ord-1");
      expect(event.amount).toBe(199000);
      expect(event.success).toBe(true);
    });
  });

  describe("checkStatus", () => {
    test("trả về paid khi vnp_ResponseCode=00", async () => {
      Object.assign(process.env, ENV);
      const adapter = new VnPayAdapter();
      const origFetch = globalThis.fetch;
      globalThis.fetch = (async () => new Response(JSON.stringify({
        vnp_ResponseCode: "00",
      }), { status: 200 })) as any;
      const result = await adapter.checkStatus("ord-1");
      expect(result.status).toBe("paid");
      globalThis.fetch = origFetch;
    });

    test("trả về pending khi vnp_ResponseCode != 00", async () => {
      Object.assign(process.env, ENV);
      const adapter = new VnPayAdapter();
      const origFetch = globalThis.fetch;
      globalThis.fetch = (async () => new Response(JSON.stringify({
        vnp_ResponseCode: "91",
      }), { status: 200 })) as any;
      const result = await adapter.checkStatus("ord-1");
      expect(result.status).toBe("pending");
      globalThis.fetch = origFetch;
    });
  });
});
