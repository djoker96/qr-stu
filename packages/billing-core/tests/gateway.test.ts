import { test, expect, describe } from "bun:test";
import {
  type PaymentGateway,
  type RawWebhook,
  InvalidSignatureError,
} from "../src/payment/gateway.ts";

// FakeGateway: chứng minh interface implement được mà không cần cổng thật.
class FakeGateway implements PaymentGateway {
  readonly name = "vnpay" as const;
  async createCheckout(input: { orderId: string; amount: number; payContent: string }) {
    return {
      payContent: input.payContent,
      qrPayload: `FAKE|${input.orderId}|${input.amount}`,
      raw: { orderId: input.orderId },
    };
  }
  verifyWebhook(req: RawWebhook) {
    if (req.headers["x-sig"] !== "valid") throw new InvalidSignatureError(this.name);
    const body = req.body as { eventId: string; orderId: string; amount: number };
    return {
      gateway: this.name,
      eventId: body.eventId,
      orderId: body.orderId,
      amount: body.amount,
      success: true,
      raw: {},
    };
  }
}

describe("PaymentGateway contract", () => {
  const gw = new FakeGateway();

  test("createCheckout trả qrPayload + payContent", async () => {
    const s = await gw.createCheckout({ orderId: "O1", amount: 199_000, payContent: "QRSAAS PRO O1", workspaceId: "ws" } as never);
    expect(s.qrPayload).toContain("O1");
    expect(s.payContent).toBe("QRSAAS PRO O1");
  });

  test("verifyWebhook chữ ký hợp lệ -> event", () => {
    const ev = gw.verifyWebhook({ headers: { "x-sig": "valid" }, body: { eventId: "E1", orderId: "O1", amount: 199_000 } });
    expect(ev.eventId).toBe("E1");
    expect(ev.success).toBe(true);
  });

  test("verifyWebhook chữ ký sai -> throw InvalidSignatureError", () => {
    expect(() => gw.verifyWebhook({ headers: { "x-sig": "bad" }, body: {} })).toThrow(InvalidSignatureError);
  });
});
