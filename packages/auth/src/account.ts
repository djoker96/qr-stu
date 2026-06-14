import { eq, desc } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";

// Các field hồ sơ user được phép tự sửa (KHÔNG cho sửa email/status/passwordHash ở đây).
export interface ProfileUpdate {
  name?: string | null;
  avatarUrl?: string | null;
  phone?: string | null;
  company?: string | null;
  country?: string | null;
  timezone?: string | null;
  locale?: string | null;
}

const ALLOWED: (keyof ProfileUpdate)[] = [
  "name",
  "avatarUrl",
  "phone",
  "company",
  "country",
  "timezone",
  "locale",
];

export async function updateProfile(db: Db, userId: string, input: ProfileUpdate) {
  // chỉ nhận field whitelisted — chống mass-assignment
  const patch: Record<string, unknown> = {};
  for (const k of ALLOWED) {
    if (k in input) patch[k] = input[k];
  }
  if (Object.keys(patch).length === 0) return;
  await db.update(schema.users).set(patch).where(eq(schema.users.id, userId));
}

// Liệt kê session của user; đánh dấu session hiện tại nếu truyền currentSessionId.
export async function listUserSessions(db: Db, userId: string, currentSessionId?: string) {
  const rows = await db
    .select({
      id: schema.userSessions.id,
      ipAddress: schema.userSessions.ipAddress,
      userAgent: schema.userSessions.userAgent,
      expiresAt: schema.userSessions.expiresAt,
      createdAt: schema.userSessions.createdAt,
    })
    .from(schema.userSessions)
    .where(eq(schema.userSessions.userId, userId))
    .orderBy(desc(schema.userSessions.createdAt));
  return rows.map((r) => ({ ...r, current: r.id === currentSessionId }));
}

export async function getLoginHistory(db: Db, userId: string, limit = 50) {
  return db
    .select()
    .from(schema.loginHistory)
    .where(eq(schema.loginHistory.userId, userId))
    .orderBy(desc(schema.loginHistory.createdAt))
    .limit(limit);
}

// revoke 1 session — dùng lại invalidateSessionById (an toàn theo userId).
export { invalidateSessionById as revokeSession } from "./session.ts";
