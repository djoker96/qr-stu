import crypto from "node:crypto";
import type { CheckoutInput, CheckoutSession, PaymentGateway, RawWebhook, StatusCheckResult, WebhookEvent } from "../gateway.ts";
import { GatewayNotConfiguredError, InvalidSignatureError, InvalidWebhookError } from "../gateway.ts";
import { PAYMENT_SESSION_TTL_MINUTES } from "../../subscription/state-machine.ts";

const PAYMENT_CODE = /^QR[A-F0-9]{30}$/;

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    console.warn("sepay.configuration_missing", { variable: name });
    throw new GatewayNotConfiguredError("sepay");
  }
  return value;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function paymentCode(code: unknown, content: unknown): string | undefined {
  if (typeof code === "string" && code) return PAYMENT_CODE.test(code.toUpperCase()) ? code.toUpperCase() : undefined;
  const matches = typeof content === "string"
    ? content.toUpperCase().match(/(?<![A-Z0-9])QR[A-F0-9]{30}(?![A-Z0-9])/g)
    : null;
  return matches?.length === 1 ? matches[0] : undefined;
}

function transactionDate(value: unknown): Date | undefined {
  if (typeof value !== "string") return undefined;
  // Bank webhooks use Vietnam local time; API v2 can return explicit offsets.
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
    ? value.replace(" ", "T") + "+07:00"
    : value;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(iso)) return undefined;
  const date = new Date(iso);
  return Number.isFinite(date.getTime()) ? date : undefined;
}

export class SePayAdapter implements PaymentGateway {
  readonly name = "sepay" as const;

  async createCheckout(input: CheckoutInput): Promise<CheckoutSession> {
    if ((input.currency ?? "VND") !== "VND" || !Number.isSafeInteger(input.amount) || input.amount <= 0) {
      throw new Error("SePay requires a positive integer VND amount");
    }
    if (!PAYMENT_CODE.test(input.payContent)) throw new Error("Invalid SePay payment code");
    const account = requireEnv("SEPAY_BANK_ACCOUNT");
    const bank = requireEnv("SEPAY_BANK_CODE");
    requireEnv("SEPAY_WEBHOOK_SECRET");
    // https://developer.sepay.vn/vi/tien-ich-khac/tao-qr-code
    const url = new URL("https://vietqr.app/img");
    url.search = new URLSearchParams({ acc: account, bank, amount: String(input.amount), des: input.payContent, template: "compact" }).toString();
    if (process.env.SEPAY_ACCOUNT_HOLDER?.trim()) url.searchParams.set("holder", process.env.SEPAY_ACCOUNT_HOLDER.trim());
    return {
      payContent: input.payContent,
      qrPayload: "",
      qrImage: url.toString(),
      gatewayOrderId: input.payContent,
      expiresAt: new Date(Date.now() + PAYMENT_SESSION_TTL_MINUTES * 60_000),
      raw: {},
      checkoutType: "qr",
    };
  }

  verifyWebhook(req: RawWebhook): WebhookEvent {
    const secret = requireEnv("SEPAY_WEBHOOK_SECRET");
    const headers = new Headers(req.headers);
    const timestamp = headers.get("x-sepay-timestamp") ?? "";
    const signature = headers.get("x-sepay-signature") ?? "";
    if (!/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 ||
        !/^sha256=[a-f0-9]{64}$/i.test(signature) || typeof req.rawBody !== "string") {
      throw new InvalidSignatureError(this.name);
    }
    // Sign the original bytes, including whitespace, not JSON.stringify(body).
    // https://developer.sepay.vn/vi/sepay-webhooks/xac-thuc
    const expected = crypto.createHmac("sha256", secret).update(`${timestamp}.${req.rawBody}`).digest();
    if (!crypto.timingSafeEqual(Buffer.from(signature.slice(7), "hex"), expected)) throw new InvalidSignatureError(this.name);
    let body: Record<string, unknown>;
    try { body = asRecord(JSON.parse(req.rawBody)); } catch { throw new InvalidWebhookError(); }
    const occurredAt = transactionDate(body.transactionDate);
    if (!Number.isSafeInteger(body.id) || (body.id as number) <= 0 ||
        !Number.isSafeInteger(body.transferAmount) || (body.transferAmount as number) <= 0 ||
        !["in", "out"].includes(String(body.transferType)) || typeof body.accountNumber !== "string" || !occurredAt) {
      throw new InvalidWebhookError();
    }
    return {
      gateway: this.name,
      eventId: `bank-${body.id}`,
      orderId: "",
      paymentCode: paymentCode(body.code, body.content),
      amount: body.transferAmount as number,
      currency: "VND",
      success: body.transferType === "in" && body.accountNumber === requireEnv("SEPAY_BANK_ACCOUNT"),
      occurredAt,
      providerTransactionId: `bank-${body.id}`,
      raw: body,
    };
  }

  async checkStatus(code: string, expected?: { amount: number }): Promise<StatusCheckResult> {
    if (!PAYMENT_CODE.test(code) || !expected || !Number.isSafeInteger(expected.amount) || expected.amount <= 0) return { status: "unknown" };
    const token = requireEnv("SEPAY_API_TOKEN");
    const accountId = requireEnv("SEPAY_BANK_ACCOUNT_ID");
    const account = requireEnv("SEPAY_BANK_ACCOUNT");
    const base = (process.env.SEPAY_API_BASE_URL ?? "https://userapi.sepay.vn").replace(/\/$/, "");
    // Keep live credentials on the official live API; no redirects or sandbox fallback.
    if (base !== "https://userapi.sepay.vn") throw new GatewayNotConfiguredError(this.name);
    // https://developer.sepay.vn/vi/sepay-api/v2/giao-dich/danh-sach
    const url = new URL(`${base}/v2/transactions`);
    url.search = new URLSearchParams({ q: code, bank_account_id: accountId, transfer_type: "in", amount_in_min: String(expected.amount), amount_in_max: String(expected.amount), per_page: "100", timestamp_format: "iso8601" }).toString();
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}`, "Cache-Control": "no-store" }, redirect: "error", signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
      console.warn("sepay.transactions_api_failed", { httpStatus: response.status });
      return { status: "unknown" };
    }
    const body = asRecord(await response.json().catch(() => null));
    if (body.status !== "success" || !Array.isArray(body.data)) return { status: "unknown" };
    const matches = body.data.map(asRecord).filter(row =>
      row.bank_account_id === accountId && row.account_number === account && row.transfer_type === "in" &&
      row.amount_in === expected.amount && row.amount_out === 0 && paymentCode(row.code, row.transaction_content) === code &&
      typeof row.id === "string" && /^[a-f0-9-]{36}$/i.test(row.id) && transactionDate(row.transaction_date),
    );
    const pagination = asRecord(asRecord(body.meta).pagination);
    // A unique code normally returns one row. Ambiguous/incomplete results need review, never a guessed payment.
    if (pagination.has_more !== false || matches.length > 1) return { status: "unknown" };
    const row = matches[0];
    if (!row) return { status: body.data.length === 0 ? "pending" : "unknown" };
    return { status: "paid", amount: row.amount_in as number, currency: "VND", providerTransactionId: `api-${row.id}`, occurredAt: transactionDate(row.transaction_date) };
  }
}
