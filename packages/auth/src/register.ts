import { eq, and, isNull } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { hashPassword } from "./password.ts";
import { generateToken, hashToken, checkToken, type StoredToken } from "./tokens.ts";
import type { CaptchaVerifier } from "./turnstile.ts";
import type { EmailSender } from "./email.ts";

export const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const MIN_PASSWORD_LEN = 8;

export interface RegisterInput {
  email: string;
  password: string;
  captchaToken: string;
  remoteIp?: string | null;
}

export interface RegisterDeps {
  captcha: CaptchaVerifier;
  email: EmailSender;
  now?: Date;
}

export type RegisterResult =
  | { ok: true }
  | { ok: false; reason: "captcha" | "weak_password" };

// Đăng ký: Turnstile → tạo user chưa verify → gửi token verify.
// Email đã tồn tại → trả {ok:true} generic (chống enumeration), KHÔNG tạo trùng.
export async function registerUser(
  db: Db,
  input: RegisterInput,
  deps: RegisterDeps,
): Promise<RegisterResult> {
  const now = deps.now ?? new Date();

  if (!(await deps.captcha.verify(input.captchaToken, input.remoteIp))) {
    return { ok: false, reason: "captcha" };
  }
  if (input.password.length < MIN_PASSWORD_LEN) {
    return { ok: false, reason: "weak_password" };
  }

  const email = input.email.trim().toLowerCase();
  const [existing] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  if (existing) {
    // không lộ tồn tại — phản hồi generic, không tạo trùng
    return { ok: true };
  }

  const passwordHash = await hashPassword(input.password);
  const [user] = await db
    .insert(schema.users)
    .values({ email, passwordHash })
    .returning({ id: schema.users.id });

  const { raw, hash } = generateToken(32);
  await db.insert(schema.emailVerificationTokens).values({
    userId: user!.id,
    tokenHash: hash,
    expiresAt: new Date(now.getTime() + EMAIL_VERIFY_TTL_MS),
  });
  await deps.email.sendVerification(email, raw);

  return { ok: true };
}

export type VerifyEmailResult =
  | { status: "verified"; userId: string }
  | { status: "invalid" | "expired" | "consumed" };

// Verify token → set emailVerifiedAt + consume (one-time).
export async function verifyEmail(
  db: Db,
  rawToken: string,
  now: Date = new Date(),
): Promise<VerifyEmailResult> {
  const hash = hashToken(rawToken);
  const [row] = await db
    .select()
    .from(schema.emailVerificationTokens)
    .where(eq(schema.emailVerificationTokens.tokenHash, hash))
    .limit(1);

  const stored: StoredToken | null = row
    ? { tokenHash: row.tokenHash, expiresAt: row.expiresAt, consumedAt: row.consumedAt }
    : null;
  const status = checkToken(stored, rawToken, now);
  if (status !== "valid") return { status: status === "invalid" ? "invalid" : status };

  // Consume atomic: chỉ 1 request thắng race (WHERE consumed_at IS NULL).
  const consumed = await db
    .update(schema.emailVerificationTokens)
    .set({ consumedAt: now })
    .where(
      and(
        eq(schema.emailVerificationTokens.id, row!.id),
        isNull(schema.emailVerificationTokens.consumedAt),
      ),
    )
    .returning({ id: schema.emailVerificationTokens.id });
  if (consumed.length === 0) return { status: "consumed" }; // thua race

  await db
    .update(schema.users)
    .set({ emailVerifiedAt: now })
    .where(eq(schema.users.id, row!.userId));

  return { status: "verified", userId: row!.userId };
}
