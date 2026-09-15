import crypto from "node:crypto";
import type {
  CheckoutInput,
  CheckoutSession,
  GatewayName,
  PaymentGateway,
  RawWebhook,
  StatusCheckResult,
  WebhookEvent,
} from "../gateway.ts";
import { GatewayNotConfiguredError, InvalidSignatureError } from "../gateway.ts";

const SIGNED_FIELDS = [
  "order_amount",
  "merchant",
  "currency",
  "operation",
  "order_description",
  "order_invoice_number",
  "customer_id",
  "payment_method",
  "success_url",
  "error_url",
  "cancel_url",
] as const;

function requireEnv(name: string, gateway: GatewayName): string {
  const value = process.env[name];
  if (!value) throw new GatewayNotConfiguredError(gateway);
  return value;
}

function signFields(fields: Record<string, string>, secret: string): string {
  const signed = SIGNED_FIELDS
    .filter((field) => fields[field] !== undefined)
    .map((field) => `${field}=${fields[field]}`)
    .join(",");
  return crypto.createHmac("sha256", secret).update(signed).digest("base64");
}

function header(headers: Record<string, string>, name: string): string | undefined {
  const wanted = name.toLowerCase();
  return Object.entries(headers).find(([key]) => key.toLowerCase() === wanted)?.[1];
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { return {}; }
  }
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : Number.NaN;
}

function epochSeconds(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value > 10_000_000_000 ? value / 1000 : value;
  }
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return numeric > 10_000_000_000 ? numeric / 1000 : numeric;
  const parsed = Date.parse(String(value ?? ""));
  return Number.isFinite(parsed) ? parsed / 1000 : 0;
}

function apiBase(): string {
  return (process.env.SEPAY_API_BASE ?? "https://pgapi.sepay.vn").replace(/\/$/, "");
}

function apiHeaders(merchant: string, secret: string): Record<string, string> {
  return {
    Authorization: `Basic ${Buffer.from(`${merchant}:${secret}`).toString("base64")}`,
    "Content-Type": "application/json",
  };
}

function orderRecord(value: unknown): Record<string, unknown> | undefined {
  const order = asRecord(value);
  if (!Object.keys(order).length) return undefined;
  return order;
}

function matchesOrder(order: Record<string, unknown>, orderId: string): boolean {
  return [order.order_id, order.order_invoice_number].some((value) => String(value ?? "") === orderId);
}

function statusResult(order: Record<string, unknown>): StatusCheckResult {
  const status = String(order.order_status ?? "").toUpperCase();
  const transactions = Array.isArray(order.transactions) ? order.transactions : [];
  const transaction = transactions
    .map(asRecord)
    .find((candidate) => ["APPROVED", "CAPTURED", "PAID"].includes(String(candidate.transaction_status ?? "").toUpperCase()))
    ?? asRecord(transactions[0]);
  const transactionStatus = String(transaction.transaction_status ?? "").toUpperCase();
  const providerTransactionId = String(transaction.transaction_id ?? transaction.id ?? order.order_id ?? "") || undefined;
  const amount = asNumber(order.order_amount ?? transaction.transaction_amount);
  const currency = String(order.order_currency ?? transaction.transaction_currency ?? "").toUpperCase();
  return {
    status: ["APPROVED", "CAPTURED", "PAID"].includes(status) || ["APPROVED", "CAPTURED", "PAID"].includes(transactionStatus)
      ? "paid"
      : status ? "pending" : "unknown",
    amount: Number.isNaN(amount) ? undefined : amount,
    currency: currency === "VND" ? "VND" : undefined,
    providerTransactionId,
  };
}

export class SePayAdapter implements PaymentGateway {
  readonly name: GatewayName = "sepay";

  async createCheckout(input: CheckoutInput): Promise<CheckoutSession> {
    if ((input.currency ?? "VND") !== "VND") {
      throw new Error("SePay only supports VND checkout");
    }
    const merchant = requireEnv("SEPAY_MERCHANT", this.name);
    const secret = requireEnv("SEPAY_SECRET_KEY", this.name);
    const callback = input.returnUrl ?? requireEnv("SEPAY_SUCCESS_URL", this.name);
    const fields: Record<string, string> = {
      order_amount: String(input.amount),
      merchant,
      currency: "VND",
      operation: "PURCHASE",
      order_description: input.payContent,
      order_invoice_number: input.orderId,
      payment_method: process.env.SEPAY_PAYMENT_METHOD ?? "BANK_TRANSFER",
      success_url: callback,
      error_url: process.env.SEPAY_ERROR_URL ?? callback,
      cancel_url: process.env.SEPAY_CANCEL_URL ?? callback,
    };
    fields.signature = signFields(fields, secret);
    const checkoutUrl = process.env.SEPAY_CHECKOUT_URL ?? "https://pay.sepay.vn/v1/checkout/init";
    const expiresAt = new Date(Date.now() + 10 * 60_000);
    return {
      payContent: input.payContent,
      qrPayload: "",
      payUrl: checkoutUrl,
      gatewayOrderId: input.orderId,
      expiresAt,
      raw: fields,
      checkoutType: "form_post",
      formAction: checkoutUrl,
      formFields: fields,
    };
  }

  verifyWebhook(req: RawWebhook): WebhookEvent {
    const secret = requireEnv("SEPAY_IPN_SECRET", this.name);
    const received = header(req.headers, "x-secret-key");
    const actual = Buffer.from(received ?? "");
    const expected = Buffer.from(secret);
    if (!received || actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
      throw new InvalidSignatureError(this.name);
    }
    const body = asRecord(req.body ?? req.rawBody);
    const timestamp = epochSeconds(body.timestamp);
    const tolerance = Number(process.env.SEPAY_IPN_TOLERANCE_SECONDS ?? 900);
    if (!timestamp || !Number.isFinite(tolerance) || tolerance < 0 || Math.abs(Date.now() / 1000 - timestamp) > tolerance) {
      throw new InvalidSignatureError(this.name);
    }
    const order = asRecord(body.order);
    const transaction = asRecord(body.transaction);
    const currency = String(transaction.transaction_currency ?? order.order_currency ?? "VND").toUpperCase();
    const eventId = String(transaction.id ?? transaction.transaction_id ?? "");
    const notificationType = String(body.notification_type ?? "");
    const status = String(transaction.transaction_status ?? order.order_status ?? "").toUpperCase();
    return {
      gateway: this.name,
      eventId,
      orderId: String(order.order_invoice_number ?? order.order_id ?? ""),
      amount: asNumber(transaction.transaction_amount ?? order.order_amount),
      currency: currency === "VND" ? "VND" : undefined,
      success: notificationType === "ORDER_PAID" && ["APPROVED", "CAPTURED", "PAID"].includes(status),
      providerTransactionId: String(transaction.transaction_id ?? transaction.id ?? "") || undefined,
      raw: body,
    };
  }

  async checkStatus(orderId: string): Promise<StatusCheckResult> {
    const merchant = requireEnv("SEPAY_MERCHANT", this.name);
    const secret = requireEnv("SEPAY_SECRET_KEY", this.name);
    const headers = apiHeaders(merchant, secret);

    // Form checkout only gives us the invoice number before the provider has
    // created its own order id. Try the detail endpoint first for provider
    // order ids, then search by our invoice number.
    const detail = await fetch(`${apiBase()}/v1/order/detail/${encodeURIComponent(orderId)}`, { headers });
    if (detail.ok) {
      const body = asRecord(await detail.json().catch(() => ({})));
      const order = orderRecord(body.data);
      if (order && matchesOrder(order, orderId)) return statusResult(order);
    }
    if (detail.status !== 404) return { status: "unknown" };

    const listUrl = new URL(`${apiBase()}/v1/order`);
    listUrl.searchParams.set("per_page", "10");
    listUrl.searchParams.set("page", "1");
    listUrl.searchParams.set("q", orderId);
    const list = await fetch(listUrl, { headers });
    if (!list.ok) return { status: "unknown" };
    const body = asRecord(await list.json().catch(() => ({})));
    const orders = Array.isArray(body.data) ? body.data : [];
    const order = orders.map(orderRecord).find((candidate) => candidate && matchesOrder(candidate, orderId));
    return order ? statusResult(order) : { status: "unknown" };
  }
}

export { signFields as signSePayFields };
