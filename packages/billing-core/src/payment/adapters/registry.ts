import type {
  PaymentGateway, GatewayName, RawWebhook, WebhookEvent,
  CheckoutInput, CheckoutSession, StatusCheckResult,
} from "../gateway.ts";

export class NotImplementedError extends Error {
  constructor(gateway: GatewayName) {
    super(`Adapter chưa cài đặt cho gateway: ${gateway} (chờ sandbox creds + docs chữ ký)`);
    this.name = "NotImplementedError";
  }
}

// Stub adapter — sẽ được thay bằng adapter thật trong Tasks 3-6.
class StubAdapter implements PaymentGateway {
  constructor(readonly name: GatewayName) {}
  async createCheckout(_input: CheckoutInput): Promise<CheckoutSession> {
    throw new NotImplementedError(this.name);
  }
  verifyWebhook(_req: RawWebhook): WebhookEvent {
    throw new NotImplementedError(this.name);
  }
  async checkStatus(_orderId: string): Promise<StatusCheckResult> {
    throw new NotImplementedError(this.name);
  }
}

const REGISTRY: Record<GatewayName, PaymentGateway> = {
  vnpay: new StubAdapter("vnpay"),
  momo: new StubAdapter("momo"),
  zalopay: new StubAdapter("zalopay"),
};

export function getGateway(name: string): PaymentGateway {
  const gw = REGISTRY[name as GatewayName];
  if (!gw) throw new Error(`Unknown gateway: ${name}`);
  return gw;
}

export function isGatewayName(name: string): name is GatewayName {
  return name === "vnpay" || name === "momo" || name === "zalopay";
}
