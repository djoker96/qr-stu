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

export class MoMoAdapter implements PaymentGateway {
  readonly name: GatewayName = "momo";
  private endpoint = optionalEnv("MOMO_ENDPOINT", "https://test-payment.momo.vn");

  async createCheckout(input: CheckoutInput): Promise<CheckoutSession> {
    const partnerCode = requireEnv("MOMO_PARTNER_CODE", this.name);
    const accessKey = requireEnv("MOMO_ACCESS_KEY", this.name);
    const secretKey = requireEnv("MOMO_SECRET_KEY", this.name);
    const redirectUrl = input.returnUrl ?? requireEnv("MOMO_RETURN_URL", this.name);
    const ipnUrl = requireEnv("MOMO_IPN_URL", this.name);
    const requestId = `${input.orderId}-${Date.now()}`;
    const orderId = input.orderId;
    const requestType = "captureWallet";

    // Build signature string: sorted keys (accessKey, amount, extraData, ipnUrl, orderId, orderInfo, partnerCode, redirectUrl, requestId, requestType)
    const raw: Record<string, string> = {
      accessKey,
      amount: String(input.amount),
      extraData: "",
      ipnUrl,
      orderId,
      orderInfo: input.payContent,
      partnerCode,
      redirectUrl,
      requestId,
      requestType,
    };
    const signData = Object.keys(raw).sort().map(k => `${k}=${raw[k]}`).join("&");
    const signature = crypto.createHmac("sha256", secretKey).update(signData).digest("hex");

    const body = {
      partnerCode,
      accessKey,
      requestId,
      amount: input.amount,
      orderId,
      orderInfo: input.payContent,
      redirectUrl,
      ipnUrl,
      requestType,
      extraData: "",
      signature,
      lang: "vi",
    };

    const res = await fetch(`${this.endpoint}/v2/gateway/api/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json() as Record<string, unknown>;
    if (data.resultCode !== 0) {
      throw new Error(`MoMo createCheckout failed: ${data.message ?? "unknown"}`);
    }

    return {
      payContent: input.payContent,
      qrPayload: JSON.stringify(data),  // contains qrImage URL
      payUrl: data.payUrl as string | undefined,
      gatewayOrderId: orderId,
      expiresAt: new Date(Date.now() + 10 * 60_000),
      raw: data,
    };
  }

  verifyWebhook(req: RawWebhook): WebhookEvent {
    const accessKey = requireEnv("MOMO_ACCESS_KEY", this.name);
    const secretKey = requireEnv("MOMO_SECRET_KEY", this.name);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const receivedSig = body.signature as string;
    if (!receivedSig) throw new InvalidSignatureError(this.name);

    // MoMo signature string: fixed order, NOT sorted
    const signData = `accessKey=${accessKey}&amount=${body.amount ?? ""}&extraData=${body.extraData ?? ""}` +
      `&message=${body.message ?? ""}&orderId=${body.orderId ?? ""}&orderInfo=${body.orderInfo ?? ""}` +
      `&orderType=${body.orderType ?? ""}&partnerCode=${body.partnerCode ?? ""}` +
      `&payType=${body.payType ?? ""}&requestId=${body.requestId ?? ""}` +
      `&responseTime=${body.responseTime ?? ""}&resultCode=${body.resultCode ?? ""}` +
      `&transId=${body.transId ?? ""}`;
    const expectedSig = crypto.createHmac("sha256", secretKey).update(signData).digest("hex");

    const a = Buffer.from(receivedSig, "hex");
    const b = Buffer.from(expectedSig, "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new InvalidSignatureError(this.name);
    }

    return {
      gateway: this.name,
      eventId: (body.transId as string) ?? (body.orderId as string),
      orderId: body.orderId as string,
      amount: Number(body.amount),
      currency: "VND",
      success: body.resultCode === 0,
      providerTransactionId: typeof body.transId === "string" ? body.transId : undefined,
      raw: body as Record<string, unknown>,
    };
  }

  async checkStatus(orderId: string): Promise<StatusCheckResult> {
    const partnerCode = requireEnv("MOMO_PARTNER_CODE", this.name);
    const accessKey = requireEnv("MOMO_ACCESS_KEY", this.name);
    const secretKey = requireEnv("MOMO_SECRET_KEY", this.name);
    const requestId = `${orderId}-${Date.now()}`;
    const raw: Record<string, string> = {
      accessKey,
      orderId,
      partnerCode,
      requestId,
    };
    const signData = Object.keys(raw).sort().map(k => `${k}=${raw[k]}`).join("&");
    const signature = crypto.createHmac("sha256", secretKey).update(signData).digest("hex");
    const body = {
      partnerCode, accessKey, requestId, orderId, signature,
      lang: "vi",
    };

    const res = await fetch(`${this.endpoint}/v2/gateway/api/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return { status: "unknown" };
    const data = await res.json() as Record<string, unknown>;
    if (data.resultCode === 0) {
      const amount = Number(data.amount);
      return {
        status: "paid",
        amount: Number.isFinite(amount) ? amount : undefined,
        currency: "VND",
        providerTransactionId: typeof data.transId === "string" ? data.transId : undefined,
      };
    }
    return { status: "pending" };
  }
}
