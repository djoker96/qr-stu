import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import {
  getGateway,
  isGatewayName,
  ingestWebhook,
  InvalidSignatureError,
} from "@qr/billing-core";

export const runtime = "nodejs";

// IPN/webhook ingest — verify chữ ký (adapter thật) -> ingest idempotent.
// Adapter thật throw GatewayNotConfiguredError nếu thiếu env, InvalidSignatureError nếu sai chữ ký.
export async function POST(req: Request, ctx: { params: Promise<{ gateway: string }> }) {
  const { gateway } = await ctx.params;
  if (!isGatewayName(gateway)) {
    return NextResponse.json({ error: "unknown_gateway" }, { status: 404 });
  }

  const headers: Record<string, string> = {};
  req.headers.forEach((v, k) => (headers[k] = v));
  const bodyText = await req.text();
  let body: unknown;
  try {
    body = bodyText ? JSON.parse(bodyText) : {};
  } catch {
    body = bodyText;
  }

  try {
    const event = getGateway(gateway).verifyWebhook({ headers, body });
    const result = await ingestWebhook(getDb(), event);
    // Idempotent: duplicate vẫn trả 200 (cổng không retry vô hạn).
    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    if (e instanceof InvalidSignatureError) {
      return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
    }
    throw e;
  }
}
