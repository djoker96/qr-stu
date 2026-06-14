// PaymentGateway abstraction — billing core phụ thuộc interface, KHÔNG gateway cụ thể.
// Thêm gateway mới (vd Stripe) = thêm adapter, không sửa core.
export type GatewayName = "vnpay" | "momo" | "zalopay";

export interface CheckoutInput {
  workspaceId: string;
  amount: number; // integer minor unit (đồng)
  orderId: string;
  payContent: string;
}

export interface CheckoutSession {
  payContent: string;
  qrPayload: string; // payload để render mã QR thanh toán
  payUrl?: string;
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
}
