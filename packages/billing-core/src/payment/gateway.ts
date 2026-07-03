// PaymentGateway abstraction — billing core phụ thuộc interface, KHÔNG gateway cụ thể.
// Thêm gateway mới (vd Stripe) = thêm adapter, không sửa core.
import type { Tier, BillingCycle } from "../plans.ts";

export type GatewayName = "vnpay" | "momo" | "zalopay";

export interface CheckoutInput {
  workspaceId: string;
  amount: number; // integer minor unit (đồng)
  orderId: string;
  payContent: string;
  returnUrl?: string;       // MoMo/ZaloPay redirect URL sau user xác nhận
  planTier?: Tier;
  billingCycle?: BillingCycle;
}

export interface CheckoutSession {
  payContent: string;
  qrPayload: string; // payload để render mã QR thanh toán
  payUrl?: string;
  gatewayOrderId: string;   // orderId từ gateway (khác our sessionId)
  expiresAt: Date;
  raw: Record<string, unknown>;
}

export interface RawWebhook {
  headers: Record<string, string>;
  body: unknown;
}

export interface WebhookEvent {
  gateway: GatewayName;
  eventId: string; // dùng cho idempotency unique (gateway, eventId)
  orderId: string;
  amount: number;
  success: boolean;
  raw: Record<string, unknown>;
}

export interface StatusCheckResult {
  status: "paid" | "pending" | "unknown";
}

export class InvalidSignatureError extends Error {
  constructor(gateway: GatewayName) {
    super(`Invalid webhook signature for gateway: ${gateway}`);
    this.name = "InvalidSignatureError";
  }
}

export interface PaymentGateway {
  readonly name: GatewayName;
  createCheckout(input: CheckoutInput): Promise<CheckoutSession>;
  verifyWebhook(req: RawWebhook): WebhookEvent; // throws InvalidSignatureError
  checkStatus(orderId: string): Promise<StatusCheckResult>;
}

export { GatewayNotConfiguredError } from "./gateway-not-configured-error.ts";
