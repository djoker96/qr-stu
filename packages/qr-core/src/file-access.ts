/**
 * File access control: password verification + short-lived access tokens.
 *
 * For File QR (8L) security. Uses HMAC-signed tokens so the serve endpoint
 * can validate access without DB lookups.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import { hashQrPassword, verifyQrPassword } from "./password.ts";

// ─── Password hashing (reuse QR password scheme) ────────────

export { hashQrPassword };

export async function verifyFilePassword(raw: string, hash: string, salt: string): Promise<boolean> {
  return verifyQrPassword(raw, hash, salt);
}

// ─── Access tokens ──────────────────────────────────────────

const TOKEN_TTL_MS = 5 * 60 * 1000; // 5 minutes
const DEV_SECRET = "file-access-dev-secret-change-in-prod";

function defaultSecret(): string {
  const secret = process.env.FILE_ACCESS_SECRET;
  if (secret && secret.length >= 32 && secret !== DEV_SECRET && secret !== "change-me") {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("FILE_ACCESS_SECRET must be a non-default value of at least 32 characters in production");
  }
  return DEV_SECRET;
}

export interface FileAccessPayload {
  fileId: string;
  iat: number; // issued at (unix ms)
  exp: number; // expiry (unix ms)
}

/**
 * Create a short-lived access token for a file.
 * Format: base64url(payload) . base64url(signature)
 */
export function createFileAccessToken(fileId: string, secret: string = defaultSecret(), now = Date.now()): string {
  const key = secret;
  const payload: FileAccessPayload = {
    fileId,
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64")
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const signature = createHmac("sha256", key)
    .update(encodedPayload, "utf8")
    .digest("base64")
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

  return `${encodedPayload}.${signature}`;
}

/**
 * Validate an access token and return the payload if valid, or null.
 */
export function verifyFileAccessToken(token: string, secret: string = defaultSecret(), now = Date.now()): FileAccessPayload | null {
  const key = secret;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const encodedPayload = parts[0];
  const signature = parts[1];

  if (!encodedPayload || !signature) return null;

  // Verify signature
  const expectedSig = createHmac("sha256", key)
    .update(encodedPayload, "utf8")
    .digest("base64url");

  try {
    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
  } catch {
    return null;
  }

  // Parse and check expiry
  try {
    // Convert base64url back to standard base64 for decoding
    const base64 = encodedPayload.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - encodedPayload.length % 4) % 4);
    const payload = JSON.parse(
      Buffer.from(base64, "base64").toString("utf8"),
    ) as Record<string, unknown>;
    if (
      typeof payload.fileId !== "string" || !payload.fileId ||
      typeof payload.iat !== "number" || !Number.isFinite(payload.iat) ||
      typeof payload.exp !== "number" || !Number.isFinite(payload.exp) ||
      payload.exp < payload.iat || payload.exp - payload.iat !== TOKEN_TTL_MS ||
      payload.iat > now || now > payload.exp
    ) return null;
    return payload as unknown as FileAccessPayload;
  } catch {
    return null;
  }
}

/**
 * Extract and validate access token from request URL query params.
 */
export function getFileAccessTokenFromUrl(url: string, expectedFileId: string, secret: string = defaultSecret()): boolean {
  const parsed = new URL(url, "http://localhost");
  const token = parsed.searchParams.get("token");
  if (!token) return false;

  const payload = verifyFileAccessToken(token, secret);
  if (!payload) return false;
  if (payload.fileId !== expectedFileId) return false;

  return true;
}
