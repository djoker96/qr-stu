import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Password protection cho QR (KHÔNG phải credential đăng nhập). sha256(salt+raw) + salt per-QR.
// Edge redirect so khớp nhanh, stateless (docs spec 8D #2).
export interface QrPasswordHash {
  hash: string;
  salt: string;
}

export function hashQrPassword(raw: string): QrPasswordHash {
  const salt = randomBytes(16).toString("hex");
  const hash = createHash("sha256").update(salt + raw).digest("hex");
  return { hash, salt };
}

export function verifyQrPassword(raw: string, hash: string, salt: string): boolean {
  const computed = createHash("sha256").update(salt + raw).digest("hex");
  const actual = Buffer.from(computed);
  const expected = Buffer.from(hash);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const QR_ACCESS_TTL_MS = 5 * 60 * 1000;
const QR_ACCESS_DEV_SECRET = "qr-access-dev-secret-change-in-production";

function qrAccessSecret(): string {
  const secret = process.env.QR_ACCESS_SECRET ?? process.env.FILE_ACCESS_SECRET;
  if (secret && secret.length >= 32 && secret !== "change-me") return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("QR_ACCESS_SECRET must be at least 32 characters in production");
  }
  return QR_ACCESS_DEV_SECRET;
}

export function qrAccessCookieName(qrId: string): string {
  return `qr_access_${qrId.replaceAll("-", "")}`;
}

export function createQrAccessToken(
  qrId: string,
  passwordHash: string,
  now = Date.now(),
  secret = qrAccessSecret(),
): string {
  const payload = Buffer.from(JSON.stringify({ qrId, passwordHash, exp: now + QR_ACCESS_TTL_MS }))
    .toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyQrAccessToken(
  token: string | undefined,
  qrId: string,
  passwordHash: string,
  now = Date.now(),
  secret = qrAccessSecret(),
): boolean {
  if (!token) return false;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return false;
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const actualBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  if (actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) return false;
  try {
    const value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
    return value.qrId === qrId
      && value.passwordHash === passwordHash
      && typeof value.exp === "number"
      && value.exp >= now;
  } catch {
    return false;
  }
}
