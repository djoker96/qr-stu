import { createHash, randomBytes } from "node:crypto";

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
  return computed === hash;
}
