// PaymentGateway abstraction — billing core phụ thuộc interface, KHÔNG gateway cụ thể.
// Thêm gateway mới (vd Stripe) = thêm adapter, không sửa core.
import type { Currency, Tier, BillingCycle } from "../plans.ts";

export type GatewayName = "vnpay" | "momo" | "zalopay" | "sepay" | "paddle";

export interface CheckoutInput {
  workspaceId: string;
  amount: number; // integer minor unit (đồng)
  currency?: Currency;
  orderId: string;
  payContent: string;
  returnUrl?: string;       // MoMo/ZaloPay redirect URL sau user xác nhận
  planTier?: Tier;
  billingCycle?: BillingCycle;
  customerEmail?: string;
  billingCountry?: string;
}

export interface CheckoutSession {
  payContent: string;
  qrPayload: string; // payload để render mã QR thanh toán
  qrImage?: string; // Provider image URL; never encode this URL into another QR.
  payUrl?: string;
  gatewayOrderId: string;   // orderId từ gateway (khác our sessionId)
  expiresAt: Date;
  raw: Record<string, unknown>;
  checkoutType?: "qr" | "redirect" | "form_post" | "paddle" | "provider";
  formAction?: string;
  formFields?: Record<string, string>;
  providerTransactionId?: string;
  providerCustomerId?: string;
  providerSubscriptionId?: string;
}

export interface ProviderSubscriptionQuote {
  amount: number;
  tax: number;
  total: number;
  currency: Currency;
  nextBilledAt?: Date;
  transactionId?: string;
}

export interface RawWebhook {
  headers: Record<string, string>;
  body: unknown;
  /** Exact request bytes/text, required by providers signing the raw payload. */
  rawBody?: string;
}

export interface WebhookEvent {
  gateway: GatewayName;
  eventId: string; // dùng cho idempotency unique (gateway, eventId)
  orderId: string;
  paymentCode?: string; // Bank-transfer reference, distinct from a session UUID.
  amount: number;
  currency?: Currency;
  success: boolean;
  raw: Record<string, unknown>;
  eventType?: string;
  occurredAt?: Date;
  providerTransactionId?: string;
  subscription?: {
    providerSubscriptionId?: string;
    providerCustomerId?: string;
    providerPriceId?: string;
    status?: string;
    currentPeriodEnd?: Date;
    cancelAtPeriodEnd?: boolean;
  };
}

export interface StatusCheckResult {
  status: "paid" | "pending" | "unknown";
  amount?: number;
  currency?: Currency;
  providerTransactionId?: string;
  providerSubscriptionId?: string;
  currentPeriodEnd?: Date;
  occurredAt?: Date;
}

export class InvalidWebhookError extends Error {
  constructor() {
    super("Invalid webhook payload");
    this.name = "InvalidWebhookError";
  }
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
  checkStatus(orderId: string, expected?: { amount: number; orderId?: string }): Promise<StatusCheckResult>;
  previewSubscriptionChange?(subscriptionId: string, tier: Tier, cycle: BillingCycle): Promise<ProviderSubscriptionQuote>;
  updateSubscription?(
    subscriptionId: string,
    tier: Tier,
    cycle: BillingCycle,
    customData: { orderId: string; workspaceId: string },
  ): Promise<CheckoutSession>;
}

export { GatewayNotConfiguredError } from "./gateway-not-configured-error.ts";
