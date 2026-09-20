import crypto from "node:crypto";
import type {
  CheckoutInput,
  CheckoutSession,
  GatewayName,
  PaymentGateway,
  RawWebhook,
  StatusCheckResult,
  WebhookEvent,
  ProviderSubscriptionQuote,
} from "../gateway.ts";
import type { BillingCycle, Currency, Tier } from "../../plans.ts";
import { GatewayNotConfiguredError, InvalidSignatureError } from "../gateway.ts";

function requireEnv(name: string, gateway: GatewayName): string {
  const value = process.env[name];
  if (!value) throw new GatewayNotConfiguredError(gateway);
  return value;
}

function apiBase(): string {
  return (process.env.PADDLE_API_BASE ?? "https://sandbox-api.paddle.com").replace(/\/$/, "");
}

function priceEnv(tier: Tier, cycle: BillingCycle): string {
  return `PADDLE_PRICE_${tier.toUpperCase()}_${cycle === "yearly" ? "YEARLY" : "MONTHLY"}`;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function numberValue(value: unknown): number | undefined {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function currencyValue(value: unknown): Currency | undefined {
  return String(value ?? "").toUpperCase() === "USD" ? "USD" : undefined;
}

function transactionQuote(value: unknown, nextBilledAt?: unknown): ProviderSubscriptionQuote {
  const transaction = record(value);
  const totals = record(record(transaction.details).totals);
  const amount = numberValue(totals.subtotal);
  const tax = numberValue(totals.tax) ?? 0;
  const total = numberValue(totals.total) ?? (amount === undefined ? undefined : amount + tax);
  if (amount === undefined || total === undefined || ![amount, tax, total].every(Number.isSafeInteger) || amount < 0 || tax < 0 || total < amount) {
    throw new Error("Paddle subscription preview returned invalid totals");
  }
  const nextDate = nextBilledAt ? new Date(String(nextBilledAt)) : undefined;
  return {
    amount,
    tax,
    total,
    currency: "USD",
    nextBilledAt: nextDate && Number.isFinite(nextDate.getTime()) ? nextDate : undefined,
    transactionId: typeof transaction.id === "string" ? transaction.id : undefined,
  };
}

function parsePaddleSignature(value: string): { timestamp: number; signatures: string[] } | null {
  const fields = new Map(value.split(";").map((part) => {
    const index = part.indexOf("=");
    return index < 0 ? ["", ""] : [part.slice(0, index).trim(), part.slice(index + 1).trim()];
  }));
  const timestamp = Number(fields.get("ts"));
  const signatures = (fields.get("h1") ?? "").split(",").filter(Boolean);
  return Number.isFinite(timestamp) && signatures.length > 0 ? { timestamp, signatures } : null;
}

function equalHex(actual: string, expected: string): boolean {
  const a = Buffer.from(actual, "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
}

export class PaddleAdapter implements PaymentGateway {
  readonly name: GatewayName = "paddle";

  async createCustomerPortalSession(customerId: string, subscriptionId?: string): Promise<string> {
    const apiKey = requireEnv("PADDLE_API_KEY", this.name);
    const payload = subscriptionId ? { subscription_ids: [subscriptionId] } : {};
    const response = await fetch(`${apiBase()}/customers/${encodeURIComponent(customerId)}/portal-sessions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const body = record(await response.json().catch(() => ({})));
    if (!response.ok) {
      throw new Error(`Paddle portal session failed: ${String(body.error ?? body.message ?? response.status)}`);
    }
    const data = record(body.data);
    const urls = record(data.urls);
    const general = record(urls.general);
    const url = [general.overview, general.transaction_history, data.url].find((value) => typeof value === "string");
    if (!url) throw new Error("Paddle portal session returned no URL");
    return url as string;
  }

  async previewSubscriptionChange(
    subscriptionId: string,
    tier: Tier,
    cycle: BillingCycle,
  ): Promise<ProviderSubscriptionQuote> {
    const data = await this.subscriptionChangeRequest(subscriptionId, tier, cycle, undefined, true);
    return transactionQuote(data.immediate_transaction, data.next_billed_at);
  }

  async updateSubscription(
    subscriptionId: string,
    tier: Tier,
    cycle: BillingCycle,
    customData: { orderId: string; workspaceId: string },
  ): Promise<CheckoutSession> {
    const data = await this.subscriptionChangeRequest(subscriptionId, tier, cycle, customData, false);
    return {
      payContent: "",
      qrPayload: "",
      // Paddle returns the updated subscription here. The resulting payment
      // transaction is linked by custom_data and confirmed by its webhook.
      gatewayOrderId: subscriptionId,
      expiresAt: new Date(Date.now() + 30 * 60_000),
      raw: data,
      checkoutType: "provider",
    };
  }

  private async subscriptionChangeRequest(
    subscriptionId: string,
    tier: Tier,
    cycle: BillingCycle,
    customData: { orderId: string; workspaceId: string } | undefined,
    preview: boolean,
  ): Promise<Record<string, unknown>> {
    const apiKey = requireEnv("PADDLE_API_KEY", this.name);
    const payload = {
      items: [{ price_id: requireEnv(priceEnv(tier, cycle), this.name), quantity: 1 }],
      proration_billing_mode: "prorated_immediately",
      on_payment_failure: "prevent_change",
      ...(customData ? { custom_data: { ...customData, planTier: tier, billingCycle: cycle, currency: "USD" } } : {}),
    };
    const suffix = preview ? "/preview" : "";
    const response = await fetch(`${apiBase()}/subscriptions/${encodeURIComponent(subscriptionId)}${suffix}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = record(await response.json().catch(() => ({})));
    if (!response.ok) throw new Error(`Paddle subscription ${preview ? "preview" : "update"} failed: ${String(body.error ?? body.message ?? response.status)}`);
    return record(body.data);
  }

  async createCheckout(input: CheckoutInput): Promise<CheckoutSession> {
    if ((input.currency ?? "USD") !== "USD") throw new Error("Paddle checkout must use USD");
    const apiKey = requireEnv("PADDLE_API_KEY", this.name);
    const tier = input.planTier;
    const cycle = input.billingCycle;
    if (!tier || !cycle || !["pro", "premium"].includes(tier)) {
      throw new Error("Paddle checkout requires a paid plan and billing cycle");
    }
    const priceId = requireEnv(priceEnv(tier, cycle), this.name);
    const customData = {
      orderId: input.orderId,
      workspaceId: input.workspaceId,
      planTier: tier,
      billingCycle: cycle,
      currency: "USD",
      billingCountry: input.billingCountry,
    };
    const payload = {
      items: [{ price_id: priceId, quantity: 1 }],
      collection_mode: "automatic",
      custom_data: customData,
    };
    const response = await fetch(`${apiBase()}/transactions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const body = record(await response.json().catch(() => ({})));
    if (!response.ok) {
      throw new Error(`Paddle createCheckout failed: ${String(body.error ?? body.message ?? response.status)}`);
    }
    const data = record(body.data);
    const transactionId = String(data.id ?? "");
    if (!transactionId) throw new Error("Paddle createCheckout returned no transaction id");
    const checkout = record(data.checkout);
    return {
      payContent: input.payContent,
      qrPayload: "",
      payUrl: typeof checkout.url === "string" ? checkout.url : undefined,
      gatewayOrderId: transactionId,
      expiresAt: new Date(Date.now() + 30 * 60_000),
      raw: data,
      checkoutType: "paddle",
      providerTransactionId: transactionId,
      providerCustomerId: typeof data.customer_id === "string" ? data.customer_id : undefined,
      providerSubscriptionId: typeof data.subscription_id === "string" ? data.subscription_id : undefined,
    };
  }

  verifyWebhook(req: RawWebhook): WebhookEvent {
    const secret = requireEnv("PADDLE_WEBHOOK_SECRET", this.name);
    // Paddle signs the exact bytes received. Re-serializing a parsed body can
    // change whitespace/key order, so never accept a reconstructed payload.
    if (typeof req.rawBody !== "string") throw new InvalidSignatureError(this.name);
    const rawBody = req.rawBody;
    const signature = parsePaddleSignature(header(req.headers, "paddle-signature") ?? "");
    if (!signature) throw new InvalidSignatureError(this.name);
    const tolerance = Number(process.env.PADDLE_WEBHOOK_TOLERANCE_SECONDS ?? 5);
    if (!Number.isFinite(tolerance) || Math.abs(Date.now() / 1000 - signature.timestamp) > tolerance) {
      throw new InvalidSignatureError(this.name);
    }
    const expected = crypto.createHmac("sha256", secret)
      .update(`${signature.timestamp}:${rawBody}`).digest("hex");
    if (!signature.signatures.some((candidate) => equalHex(candidate, expected))) {
      throw new InvalidSignatureError(this.name);
    }

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      throw new InvalidSignatureError(this.name);
    }
    const body = record(parsedBody);
    const data = record(body.data);
    const eventType = String(body.event_type ?? "");
    const custom = record(data.custom_data);
    const details = record(data.details);
    const totals = record(details.totals);
    const items = Array.isArray(data.items) ? data.items : [];
    const firstItem = record(items[0]);
    const price = record(firstItem.price);
    const unitTotals = record(price.unit_totals);
    const unitPrice = record(price.unit_price);
    // Match the catalog price before Paddle-applied tax. Tax is shown and
    // collected by Paddle but is not part of our plan amount ledger.
    const amount = numberValue(totals.subtotal ?? unitTotals.subtotal ?? unitPrice.amount) ?? 0;
    const currency = currencyValue(data.currency_code ?? unitPrice.currency_code);
    const providerSubscriptionId = typeof data.subscription_id === "string"
      ? data.subscription_id
      : eventType.startsWith("subscription.") && typeof data.id === "string" ? data.id : undefined;
    const scheduledChange = record(data.scheduled_change);
    const nextBilledAt = data.next_billed_at ?? record(data.billing_period).ends_at;
    const subscriptionStatus = typeof data.status === "string" ? data.status : undefined;
    const success = eventType.startsWith("subscription.") || ["transaction.paid", "transaction.completed"].includes(eventType);
    return {
      gateway: this.name,
      eventId: String(body.event_id ?? data.id ?? ""),
      orderId: String(custom.orderId ?? custom.paymentSessionId ?? ""),
      amount,
      currency,
      success,
      eventType,
      occurredAt: body.occurred_at ? new Date(String(body.occurred_at)) : undefined,
      providerTransactionId: typeof data.id === "string" && String(data.id).startsWith("txn_") ? data.id : undefined,
      subscription: providerSubscriptionId ? {
        providerSubscriptionId,
        providerCustomerId: typeof data.customer_id === "string" ? data.customer_id : undefined,
        providerPriceId: typeof price.id === "string" ? price.id : undefined,
        status: subscriptionStatus,
        currentPeriodEnd: nextBilledAt ? new Date(String(nextBilledAt)) : undefined,
        cancelAtPeriodEnd: scheduledChange.action === "cancel",
      } : undefined,
      raw: body,
    };
  }

  async checkStatus(orderId: string, expected?: { amount: number; orderId?: string }): Promise<StatusCheckResult> {
    const apiKey = requireEnv("PADDLE_API_KEY", this.name);
    const subscriptionUpdate = orderId.startsWith("sub_") && expected?.orderId;
    const url = subscriptionUpdate
      ? `${apiBase()}/transactions?subscription_id=${encodeURIComponent(orderId)}&per_page=30`
      : `${apiBase()}/transactions/${encodeURIComponent(orderId)}`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!response.ok) return { status: "unknown" };
    const body = record(await response.json().catch(() => ({})));
    const data = subscriptionUpdate
      ? record((Array.isArray(body.data) ? body.data : []).find((candidate) =>
          record(record(candidate).custom_data).orderId === expected.orderId,
        ))
      : record(body.data);
    if (!Object.keys(data).length) return { status: "unknown" };
    const details = record(data.details);
    const totals = record(details.totals);
    const items = Array.isArray(data.items) ? data.items : [];
    const firstItem = record(items[0]);
    const price = record(firstItem.price);
    const unitPrice = record(price.unit_price);
    const status = String(data.status ?? "");
    const billingPeriod = record(data.billing_period);
    return {
      status: ["paid", "completed"].includes(status) ? "paid" : status ? "pending" : "unknown",
      amount: numberValue(totals.subtotal ?? record(price.unit_totals).subtotal ?? unitPrice.amount),
      currency: currencyValue(data.currency_code),
      providerTransactionId: typeof data.id === "string" ? data.id : undefined,
      providerSubscriptionId: typeof data.subscription_id === "string" ? data.subscription_id : orderId.startsWith("sub_") ? orderId : undefined,
      currentPeriodEnd: validPaddleDate(billingPeriod.ends_at),
      occurredAt: validPaddleDate(data.billed_at ?? data.updated_at ?? data.created_at),
    };
  }
}

function validPaddleDate(value: unknown): Date | undefined {
  const date = value ? new Date(String(value)) : undefined;
  return date && Number.isFinite(date.getTime()) ? date : undefined;
}

function header(headers: Record<string, string>, name: string): string | undefined {
  const wanted = name.toLowerCase();
  return Object.entries(headers).find(([key]) => key.toLowerCase() === wanted)?.[1];
}
