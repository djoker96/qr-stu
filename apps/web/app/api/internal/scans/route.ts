import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { isScanEnvelope, processScanEnvelopes } from "@qr/qr-core";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = request.headers.get("x-internal-secret");
  if (!secret || secret !== process.env.INTERNAL_SECRET) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (!Array.isArray(body) || body.length < 1 || body.length > 100 || !body.every(isScanEnvelope)) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }
  await processScanEnvelopes(getDb(), body);
  return new NextResponse(null, { status: 202 });
}
