import { eq } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { verifyPassword } from "./password.ts";
import { invalidateAllSessions } from "./session.ts";

// Export dữ liệu user trước khi xóa (GDPR-style). Mở rộng thêm bảng khi cần.
export interface AccountExport {
  user: Record<string, unknown>;
  sessions: number;
  loginHistory: unknown[];
}

export async function exportAccountData(db: Db, userId: string): Promise<AccountExport> {
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  const history = await db
    .select()
    .from(schema.loginHistory)
    .where(eq(schema.loginHistory.userId, userId));
  const sessions = await db
    .select({ id: schema.userSessions.id })
    .from(schema.userSessions)
    .where(eq(schema.userSessions.userId, userId));
  // loại field nhạy cảm khỏi export
  const { passwordHash: _pw, ...safeUser } = user ?? {};
  return { user: safeUser, sessions: sessions.length, loginHistory: history };
}

export type DeleteResult =
  | { status: "ok"; export: AccountExport }
  | { status: "invalid_credentials" | "not_found" };

// Soft delete: xác nhận password → export → status=deleted + deletedAt → revoke all sessions.
// Job purge dữ liệu sau retention (làm sau, ngoài scope task này).
export async function deleteAccount(
  db: Db,
  userId: string,
  confirmPassword: string,
  now: Date = new Date(),
): Promise<DeleteResult> {
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!user || user.status === "deleted") return { status: "not_found" };
  // user OAuth-only (không có passwordHash) thì không thể confirm bằng password ở đây
  if (!user.passwordHash || !(await verifyPassword(user.passwordHash, confirmPassword))) {
    return { status: "invalid_credentials" };
  }

  const data = await exportAccountData(db, userId);
  await db
    .update(schema.users)
    .set({ status: "deleted", deletedAt: now })
    .where(eq(schema.users.id, userId));
  await invalidateAllSessions(db, userId);
  return { status: "ok", export: data };
}
