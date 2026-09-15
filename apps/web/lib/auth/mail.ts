import { NextResponse } from "next/server";
import { checkEmailRateLimit } from "@qr/auth";
import { getRateStore, requestContext } from "./deps";

export async function limitAuthEmail(req: Request, email: string): Promise<NextResponse | null> {
  const result = await checkEmailRateLimit(getRateStore(), email, requestContext(req).ipAddress ?? "unknown");
  if (result.allowed) return null;
  return NextResponse.json({ error: "rate_limited", retryAfterMs: result.retryAfterMs }, {
    status: 429, headers: { "Retry-After": String(Math.ceil(result.retryAfterMs / 1000)) },
  });
}
export function authUnavailable(): NextResponse {
  console.error("Authentication service unavailable; check provider configuration and delivery status");
  return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
}
