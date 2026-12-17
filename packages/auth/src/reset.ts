import { eq, and, isNull } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { isPasswordValid } from "./password-policy.ts";
import { hashPassword } from "./password.ts";
import { generateToken, hashToken, checkToken } from "./tokens.ts";
import { invalidateAllSessions } from "./session.ts";
import { establishEmailOwnership } from "./email-ownership.ts";
import type { EmailSender } from "./email.ts";

export const RESET_TTL_MS = 60 * 60 * 1000; // 1h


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
  if (!isPasswordValid(newPassword)) return { status: "weak_password" };

  const hash = hashToken(rawToken);
  const [token] = await db.select().from(schema.passwordResetTokens).where(eq(schema.passwordResetTokens.tokenHash, hash)).limit(1);
  if (!token) return { status: "invalid" };
  const passwordHash = await hashPassword(newPassword);
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, token.userId)).for("update");
    if (!user || user.status !== "active") return { status: "invalid" };
    const [row] = await tx.select().from(schema.passwordResetTokens).where(eq(schema.passwordResetTokens.id, token.id));
    const status = checkToken(row ?? null, rawToken, now);
    if (status !== "valid") return { status };
    const ownership = await establishEmailOwnership(tx, user, now);
    await tx.update(schema.passwordResetTokens).set({ consumedAt: now })
      .where(and(eq(schema.passwordResetTokens.userId, user.id), isNull(schema.passwordResetTokens.consumedAt)));
    await tx.update(schema.users).set({ passwordHash }).where(eq(schema.users.id, user.id));
    if (!ownership.firstVerification) await invalidateAllSessions(tx, user.id);
    return { status: "ok" };
  });
}
