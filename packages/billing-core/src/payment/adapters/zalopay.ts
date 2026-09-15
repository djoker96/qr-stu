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

// Tạo app_time theo format ZaloPay: YYYYMMDDHHmmss
function zpAppTime(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}` +
    `${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
}

export class ZaloPayAdapter implements PaymentGateway {
  readonly name: GatewayName = "zalopay";
  private endpoint = optionalEnv("ZALOPAY_ENDPOINT", "https://sb-openapi.zalopay.vn");

  async createCheckout(input: CheckoutInput): Promise<CheckoutSession> {
    const appId = parseInt(requireEnv("ZALOPAY_APP_ID", this.name));
    const key1 = requireEnv("ZALOPAY_KEY1", this.name);
    const returnUrl = input.returnUrl ?? requireEnv("ZALOPAY_RETURN_URL", this.name);
    const appUser = "user_" + input.workspaceId;
    const appTransId = input.orderId;
    const now = new Date();
    const appTime = zpAppTime(now);
    const embedData = JSON.stringify({ redirect_url: returnUrl });
    const items = JSON.stringify([]);
    const amount = String(input.amount);

    // ZaloPay mac: HMAC-SHA256(key1, `${appId}|${appTransId}|${appUser}|${amount}|${appTime}|${embedData}|${items}`)
    const macData = `${appId}|${appTransId}|${appUser}|${amount}|${appTime}|${embedData}|${items}`;
    const mac = crypto.createHmac("sha256", key1).update(macData).digest("hex");

    const body = {
      app_id: appId,
      app_trans_id: appTransId,
      app_user: appUser,
      app_time: appTime,
      amount: input.amount,
      item: items,
      embed_data: embedData,
      description: input.payContent,
      mac,
    };

    const res = await fetch(`${this.endpoint}/v2/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json() as Record<string, unknown>;
    if (data.return_code !== 1) {
      throw new Error(`ZaloPay createCheckout failed: ${data.return_message ?? "unknown"}`);
    }

    return {
      payContent: input.payContent,
      qrPayload: JSON.stringify(data),
      payUrl: data.order_url as string | undefined,
      gatewayOrderId: appTransId,
      expiresAt: new Date(now.getTime() + 10 * 60_000),
      raw: data,
    };
  }

  verifyWebhook(req: RawWebhook): WebhookEvent {
    const key2 = requireEnv("ZALOPAY_KEY2", this.name);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const receivedMac = body.mac as string;
    if (!receivedMac) throw new InvalidSignatureError(this.name);

    // ZaloPay webhook: data field is JSON string, mac = HMAC-SHA256(key2, data)
    const dataStr = (body.data as string) ?? "";
    const expectedMac = crypto.createHmac("sha256", key2).update(dataStr).digest("hex");

    const a = Buffer.from(receivedMac, "hex");
    const b = Buffer.from(expectedMac, "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new InvalidSignatureError(this.name);
    }

    // Parse data JSON để lấy orderId/amount
    const data = JSON.parse(dataStr || "{}") as Record<string, unknown>;
    return {
      gateway: this.name,
      eventId: (body.app_trans_id as string) ?? (data.app_trans_id as string) ?? "",
      orderId: (data.app_trans_id as string) ?? (body.app_trans_id as string) ?? "",
      amount: Number(data.amount),
      currency: "VND",
      success: body.return_code === 1,
      providerTransactionId: typeof data.zp_trans_id === "string" ? data.zp_trans_id : undefined,
      raw: body as Record<string, unknown>,
    };
  }

  async checkStatus(orderId: string): Promise<StatusCheckResult> {
    const appId = parseInt(requireEnv("ZALOPAY_APP_ID", this.name));
    const key1 = requireEnv("ZALOPAY_KEY1", this.name);
    // ZaloPay query mac: HMAC-SHA256(key1, `${appId}|${app_trans_id}|${key1}`)
    const macData = `${appId}|${orderId}|${key1}`;
    const mac = crypto.createHmac("sha256", key1).update(macData).digest("hex");
    const body = {
      app_id: appId,
      app_trans_id: orderId,
      mac,
    };

    const res = await fetch(`${this.endpoint}/v2/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return { status: "unknown" };
    const data = await res.json() as Record<string, unknown>;
    // return_code = 1 → thành công
    if (data.return_code === 1) {
      const amount = Number(data.amount);
      return {
        status: "paid",
        amount: Number.isFinite(amount) ? amount : undefined,
        currency: "VND",
        providerTransactionId: typeof data.zp_trans_id === "string" ? data.zp_trans_id : undefined,
      };
    }
    return { status: "pending" };
  }
}
