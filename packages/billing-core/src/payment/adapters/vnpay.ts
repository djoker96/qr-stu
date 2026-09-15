import crypto from "node:crypto";
import type {
  PaymentGateway, GatewayName, CheckoutInput, CheckoutSession,
  RawWebhook, WebhookEvent, StatusCheckResult,
} from "../gateway.ts";
import { GatewayNotConfiguredError, InvalidSignatureError } from "../gateway.ts";

function requireEnv(name: string, gateway: GatewayName): string {
  const v = process.env[name];
  if (!v) throw new GatewayNotConfiguredError(gateway);
  return v;
}

function optionalEnv(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

// Tạo createDate theo format VNPay: YYYYMMDDHHmmss
function vnCreateDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}` +
    `${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
}

export class VnPayAdapter implements PaymentGateway {
  readonly name: GatewayName = "vnpay";

  async createCheckout(input: CheckoutInput): Promise<CheckoutSession> {
    const tmnCode = requireEnv("VNPAY_TMN_CODE", this.name);
    const hashSecret = requireEnv("VNPAY_HASH_SECRET", this.name);
    const endpoint = optionalEnv("VNPAY_ENDPOINT", "https://sandbox.vnpayment.vn");
    const returnUrl = input.returnUrl ?? optionalEnv("VNPAY_RETURN_URL", "");

    const now = new Date();
    const createDate = vnCreateDate(now);
    const orderId = input.orderId;
    const amountX100 = input.amount * 100;

    const params: Record<string, string> = {
      vnp_Version: "2.1.0",
      vnp_Command: "pay",
      vnp_TmnCode: tmnCode,
      vnp_Amount: String(amountX100),
      vnp_CurrCode: "VND",
      vnp_TxnRef: orderId,
      vnp_OrderInfo: input.payContent,
      vnp_OrderType: "other",
      vnp_Locale: "vn",
      vnp_ReturnUrl: returnUrl,
      vnp_CreateDate: createDate,
      vnp_IpAddr: "127.0.0.1",
    };

    const sortedKeys = Object.keys(params).sort();
    const signData = sortedKeys.map(k => `${k}=${params[k]}`).join("&");
    const secureHash = crypto.createHmac("sha512", hashSecret).update(signData).digest("hex");
    params.vnp_SecureHash = secureHash;

    const qs = new URLSearchParams(params).toString();
    const qrPayload = `${endpoint}/paymentv2/vpcpay.html?${qs}`;

    return {
      payContent: input.payContent,
      qrPayload,
      gatewayOrderId: orderId,
      expiresAt: new Date(now.getTime() + 10 * 60_000),
      raw: params as unknown as Record<string, unknown>,
    };
  }

  verifyWebhook(req: RawWebhook): WebhookEvent {
    const hashSecret = requireEnv("VNPAY_HASH_SECRET", this.name);
    const body = ((req.body ?? {}) as Record<string, string>);
    const receivedHash = body.vnp_SecureHash;
    if (!receivedHash) throw new InvalidSignatureError(this.name);

    // Filter + sort keys (loại vnp_SecureHash)
    const filtered: Record<string, string> = {};
    for (const k of Object.keys(body)) {
      if (k !== "vnp_SecureHash" && body[k] !== "" && body[k] !== undefined) {
        filtered[k] = body[k];
      }
    }
    const sortedKeys = Object.keys(filtered).sort();
    const signData = sortedKeys.map(k => `${k}=${filtered[k]}`).join("&");
    const expectedHash = crypto.createHmac("sha512", hashSecret).update(signData).digest("hex");

    // Timing-safe compare
    const a = Buffer.from(receivedHash, "hex");
    const b = Buffer.from(expectedHash, "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new InvalidSignatureError(this.name);
    }

    return {
      gateway: this.name,
      eventId: body.vnp_TxnRef ?? body.vnp_TransactionNo ?? "",
      orderId: body.vnp_TxnRef ?? "",
      amount: parseInt(body.vnp_Amount ?? "0") / 100,
      currency: body.vnp_CurrCode === "USD" ? "USD" : "VND",
      success: body.vnp_ResponseCode === "00",
      providerTransactionId: body.vnp_TransactionNo || undefined,
      raw: body as Record<string, unknown>,
    };
  }

  async checkStatus(orderId: string): Promise<StatusCheckResult> {
    const tmnCode = requireEnv("VNPAY_TMN_CODE", this.name);
    const hashSecret = requireEnv("VNPAY_HASH_SECRET", this.name);
    const endpoint = optionalEnv("VNPAY_ENDPOINT", "https://sandbox.vnpayment.vn");
    const now = new Date();
    const transDate = vnCreateDate(now);

    const params: Record<string, string> = {
      vnp_RequestId: orderId,
      vnp_Version: "2.1.0",
      vnp_Command: "querydr",
      vnp_TmnCode: tmnCode,
      vnp_TxnRef: orderId,
      vnp_OrderInfo: `Query ${orderId}`,
      vnp_TransactionDate: transDate,
      vnp_CreateDate: transDate,
      vnp_IpAddr: "127.0.0.1",
    };
    const sortedKeys = Object.keys(params).sort();
    const signData = sortedKeys.map(k => `${k}=${params[k]}`).join("&");
    params.vnp_SecureHash = crypto.createHmac("sha512", hashSecret).update(signData).digest("hex");

    const res = await fetch(`${endpoint}/merchant_webapi/api/transaction`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    if (!res.ok) return { status: "unknown" };
    const data = await res.json() as Record<string, string>;
    // vnp_ResponseCode = "00" → giao dịch thành công
    if (data.vnp_ResponseCode === "00") {
      const amount = Number(data.vnp_Amount);
      return {
        status: "paid",
        amount: Number.isFinite(amount) ? amount / 100 : undefined,
        currency: data.vnp_CurrCode === "USD" ? "USD" : "VND",
        providerTransactionId: data.vnp_TransactionNo || undefined,
      };
    }
    return { status: "pending" };
  }
}
