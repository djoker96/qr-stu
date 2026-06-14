import { eq, and, isNull } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { hashPassword } from "./password.ts";
import { generateToken, hashToken, checkToken, type StoredToken } from "./tokens.ts";
import { invalidateAllSessions } from "./session.ts";
import type { EmailSender } from "./email.ts";

export const RESET_TTL_MS = 60 * 60 * 1000; // 1h
const MIN_PASSWORD_LEN = 8;

// Request reset — luôn trả ok generic (chống enumeration). Chỉ gửi mail nếu user tồn tại.
export async function requestPasswordReset(
  db: Db,
  email: string,
  deps: { email: EmailSender; now?: Date },
): Promise<{ ok: true }> {
  const now = deps.now ?? new Date();
  const e = email.trim().toLowerCase();
  const [user] = await db
    .select({ id: schema.users.id, status: schema.users.status })
    .from(schema.users)
    .where(eq(schema.users.email, e))
    .limit(1);

  if (user && user.status === "active") {
    const { raw, hash } = generateToken(32);
    await db.insert(schema.passwordResetTokens).values({
      userId: user.id,
      tokenHash: hash,
      expiresAt: new Date(now.getTime() + RESET_TTL_MS),
    });
    await deps.email.sendPasswordReset(e, raw);
  }
  return { ok: true };
}

export type ResetResult =
  | { status: "ok" }
  | { status: "invalid" | "expired" | "consumed" | "weak_password" };

// Đổi pass qua token → consume + REVOKE ALL sessions.
export async function resetPassword(
  db: Db,
  rawToken: string,
  newPassword: string,
  now: Date = new Date(),
): Promise<ResetResult> {
  if (newPassword.length < MIN_PASSWORD_LEN) return { status: "weak_password" };

  const [row] = await db
    .select()
    .from(schema.passwordResetTokens)
    .where(eq(schema.passwordResetTokens.tokenHash, hashToken(rawToken)))
    .limit(1);

  const stored: StoredToken | null = row
    ? { tokenHash: row.tokenHash, expiresAt: row.expiresAt, consumedAt: row.consumedAt }
    : null;
  const status = checkToken(stored, rawToken, now);
  if (status !== "valid") return { status };

  // Consume atomic trước khi đổi pass — chống reuse race.
  const consumed = await db
    .update(schema.passwordResetTokens)
    .set({ consumedAt: now })
    .where(
      and(
        eq(schema.passwordResetTokens.id, row!.id),
        isNull(schema.passwordResetTokens.consumedAt),
      ),
    )
    .returning({ id: schema.passwordResetTokens.id });
  if (consumed.length === 0) return { status: "consumed" };

  const passwordHash = await hashPassword(newPassword);
  await db
    .update(schema.users)
    .set({ passwordHash })
    .where(eq(schema.users.id, row!.userId));
  await invalidateAllSessions(db, row!.userId);

  return { status: "ok" };
}
