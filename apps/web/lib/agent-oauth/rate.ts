import { checkRateLimit, rateLimitKey } from "@qr/auth";
import { getRateStore, requestContext } from "../auth/deps.ts";
import { oauthError, sha256 } from "./protocol.ts";

export async function rateLimit(request: Request, endpoint: "authorize" | "token" | "qr", limit: number, userId?: string) {
  const subject = userId ?? requestContext(request).ipAddress ?? "unknown";
  const result = await checkRateLimit(getRateStore(), rateLimitKey(`agent-oauth:${endpoint}`, sha256(subject)), {
    max: limit, windowMs: 60_000,
  });
  if (!result.allowed) {
    return oauthError("temporarily_unavailable", 429, { "Retry-After": String(Math.ceil(result.retryAfterMs / 1000)) });
  }
}
