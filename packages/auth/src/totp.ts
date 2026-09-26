import { createHmac, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { hashToken } from "./tokens.ts";
import { SessionPolicyError } from "./session.ts";

// TOTP RFC 6238 (HMAC-SHA1, 30s step, 6 digit) — không cần lib ngoài.
const STEP_SECONDS = 30;
const DIGITS = 6;
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateSecret(bytes = 20): string {
  return base32Encode(randomBytes(bytes));
}

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(str: string): Buffer {
  const clean = str.toUpperCase().replace(/=+$/, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function hotp(secret: string, counter: number): string {
  const key = base32Decode(secret);
  const buf = Buffer.alloc(8);
  // counter big-endian 64-bit
  buf.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = createHmac("sha1", key).update(buf).digest();
  const offset = hmac[hmac.length - 1]! & 0xf;
  const bin =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return (bin % 10 ** DIGITS).toString().padStart(DIGITS, "0");
}

export function generateTOTP(secret: string, now: Date = new Date()): string {
  return hotp(secret, Math.floor(now.getTime() / 1000 / STEP_SECONDS));
}

// Verify với cửa sổ ±window step (chống lệch clock). Clock injectable.
export function verifyTOTP(
  secret: string,
  code: string,
  now: Date = new Date(),
  window = 1,
): boolean {
  const counter = Math.floor(now.getTime() / 1000 / STEP_SECONDS);
  for (let i = -window; i <= window; i++) {
    if (hotp(secret, counter + i) === code) return true;
  }
  return false;
}

export function otpauthUrl(secret: string, account: string, issuer = "QR-stu.com"): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const params = new URLSearchParams({ secret, issuer, algorithm: "SHA1", digits: String(DIGITS), period: String(STEP_SECONDS) });
  return `otpauth://totp/${label}?${params}`;
}

// Backup codes: trả raw cho user 1 lần, lưu hash sha256.
export function generateBackupCodes(count = 10): { raw: string[]; hashed: string[] } {
  const raw: string[] = [];
  for (let i = 0; i < count; i++) {
    raw.push(randomBytes(5).toString("hex")); // 10 hex chars
  }
  return { raw, hashed: raw.map(hashToken) };
}

// Consume backup code: nếu khớp, trả mảng hash còn lại (đã bỏ code dùng). null = không khớp.
export function consumeBackupCode(hashedCodes: string[], rawCode: string): string[] | null {
  const h = hashToken(rawCode);
  const idx = hashedCodes.indexOf(h);
  if (idx === -1) return null;
  return hashedCodes.filter((_, i) => i !== idx);
}

// ---------- DB-backed 2FA ----------

export interface TotpSetup {
  secret: string;
  otpauthUrl: string;
  backupCodes: string[]; // raw — hiển thị 1 lần
}

export class TwoFactorAlreadyEnabledError extends Error {
  constructor() {
    super("two_factor_already_enabled");
    this.name = "TwoFactorAlreadyEnabledError";
  }
}

// Tạo secret + backup codes (chưa enable — chờ confirm bằng mã đầu tiên).
export async function setupTotp(db: Db, userId: string, account: string): Promise<TotpSetup> {
  return db.transaction(async (tx) => {
    // All enrollment changes lock the user, including when no secret exists yet.
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, userId)).for("update");
    if (!user?.emailVerifiedAt) throw new SessionPolicyError("verification_required", userId);
    const [existing] = await tx.select().from(schema.twoFactorSecrets)
      .where(eq(schema.twoFactorSecrets.userId, userId));
    if (user.twoFactorEnabled || existing?.confirmedAt) throw new TwoFactorAlreadyEnabledError();
    const secret = generateSecret();
    const { raw, hashed } = generateBackupCodes();
    await tx
      .insert(schema.twoFactorSecrets)
      .values({ userId, secret, backupCodes: hashed, confirmedAt: null })
      .onConflictDoUpdate({
        target: schema.twoFactorSecrets.userId,
        set: { secret, backupCodes: hashed, confirmedAt: null },
      });
    return { secret, otpauthUrl: otpauthUrl(secret, account), backupCodes: raw };
  });
}

// Xác nhận setup bằng mã TOTP đầu → enable 2FA.
export async function confirmTotp(
  db: Db,
  userId: string,
  code: string,
  now: Date = new Date(),
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, userId)).for("update");
    if (!user?.emailVerifiedAt || user.twoFactorEnabled) return false;
    const [row] = await tx.select().from(schema.twoFactorSecrets)
      .where(eq(schema.twoFactorSecrets.userId, userId));
    if (!row || row.confirmedAt || !verifyTOTP(row.secret, code, now)) return false;
    await tx.update(schema.twoFactorSecrets).set({ confirmedAt: now })
      .where(eq(schema.twoFactorSecrets.userId, userId));
    await tx.update(schema.users).set({ twoFactorEnabled: true })
      .where(eq(schema.users.id, userId));
    return true;
  });
}

// Verify khi login: TOTP hoặc backup code (consume one-time). Chỉ tính khi đã confirmed.
export async function verifyUserTotp(
  db: Db,
  userId: string,
  code: string,
  now: Date = new Date(),
): Promise<boolean> {
  // Lock row trong transaction — backup code consume atomic (chống dùng lại qua race).
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(schema.twoFactorSecrets)
      .where(eq(schema.twoFactorSecrets.userId, userId))
      .limit(1)
      .for("update");
    if (!row || !row.confirmedAt) return false;

    if (verifyTOTP(row.secret, code, now)) return true;

    const remaining = consumeBackupCode(row.backupCodes, code);
    if (remaining) {
      await tx
        .update(schema.twoFactorSecrets)
        .set({ backupCodes: remaining })
        .where(eq(schema.twoFactorSecrets.userId, userId));
      return true;
    }
    return false;
  });
}

export async function disableTotp(db: Db, userId: string, code: string, now: Date = new Date()): Promise<boolean> {
  if (typeof code !== "string" || !code || code.length > 32) return false;
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, userId)).for("update");
    if (!user || !await verifyUserTotp(tx as unknown as Db, userId, code, now)) return false;
    await tx.delete(schema.twoFactorSecrets).where(eq(schema.twoFactorSecrets.userId, userId));
    await tx.update(schema.users).set({ twoFactorEnabled: false })
      .where(eq(schema.users.id, userId));
    return true;
  });
}
