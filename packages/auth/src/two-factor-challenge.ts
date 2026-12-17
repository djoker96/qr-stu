import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const TWO_FACTOR_CHALLENGE_TTL_MS = 5 * 60 * 1000;

export interface TwoFactorChallenge {
  userId: string;
  nonce: string;
  expiresAt: number;
  method: string;
  scope?: "app" | "manager";
  credentialBinding?: string;
}

function signature(body: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(body).digest();
}

export function createTwoFactorChallenge(
  userId: string,
  secret: string,
  now: Date = new Date(),
  method = "password",
  scope: "app" | "manager" = "app",
  credentialBinding?: string,
): string {
  const payload: TwoFactorChallenge = {
    userId,
    nonce: randomBytes(18).toString("base64url"),
    expiresAt: now.getTime() + TWO_FACTOR_CHALLENGE_TTL_MS,
    method,
    scope,
    ...(credentialBinding ? { credentialBinding } : {}),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${signature(body, secret).toString("base64url")}`;
}

export function verifyTwoFactorChallenge(
  token: string,
  secret: string,
  now: Date = new Date(),
): TwoFactorChallenge | null {
  if (!token || token.length > 2048) return null;
  const [body, encodedSignature, extra] = token.split(".");
  if (!body || !encodedSignature || extra !== undefined) return null;

  try {
    const actual = Buffer.from(encodedSignature, "base64url");
    const expected = signature(body, secret);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<TwoFactorChallenge>;
    if (
      typeof parsed.userId !== "string" || !parsed.userId ||
      typeof parsed.nonce !== "string" || !parsed.nonce ||
      typeof parsed.expiresAt !== "number" || !Number.isSafeInteger(parsed.expiresAt) ||
      parsed.expiresAt <= now.getTime() ||
      typeof parsed.method !== "string" || !["password", "oauth_google", "oauth_oidc", "magic_link", "email_verification"].includes(parsed.method) ||
      (parsed.scope !== undefined && parsed.scope !== "app" && parsed.scope !== "manager") ||
      (parsed.credentialBinding !== undefined &&
        (typeof parsed.credentialBinding !== "string" || !/^[0-9a-f]{64}$/.test(parsed.credentialBinding)))
    ) {
      return null;
    }
    return parsed as TwoFactorChallenge;
  } catch {
    return null;
  }
}
