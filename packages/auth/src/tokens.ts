import { createHash, randomBytes } from "node:crypto";

// Token lưu DƯỚI DẠNG HASH (sha256); gửi cho user bản raw 1 lần.
const ALPHABET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export interface TokenPair {
  raw: string;
  hash: string;
}

export interface StoredToken {
  tokenHash: string;
  expiresAt: Date;
  consumedAt: Date | null;
}

export type TokenStatus = "valid" | "invalid" | "expired" | "consumed";

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function generateToken(length = 32): TokenPair {
  const bytes = randomBytes(length);
  let raw = "";
  for (let i = 0; i < length; i++) {
    raw += ALPHABET[bytes[i]! % ALPHABET.length];
  }
  return { raw, hash: hashToken(raw) };
}

// Pure check — clock injectable. Thứ tự: tồn tại → khớp hash → chưa consume → chưa hết hạn.
export function checkToken(
  stored: StoredToken | null,
  raw: string,
  now: Date,
): TokenStatus {
  if (!stored) return "invalid";
  if (hashToken(raw) !== stored.tokenHash) return "invalid";
  if (stored.consumedAt) return "consumed";
  if (stored.expiresAt.getTime() <= now.getTime()) return "expired";
  return "valid";
}
