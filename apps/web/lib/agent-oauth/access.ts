import { and, eq, gt, isNotNull, or } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { checkPermission, getMembership } from "@qr/workspace";

export async function canReadWorkspace(userId: string, sessionId: string, workspaceId: string) {
  const db = getDb();
  const { users, userSessions } = schema;
  const [[session], role] = await Promise.all([
    db.select({ id: userSessions.id }).from(userSessions).innerJoin(users, eq(users.id, userSessions.userId)).where(and(
      eq(userSessions.id, sessionId),
      eq(userSessions.userId, userId),
      eq(userSessions.scope, "app"),
      gt(userSessions.expiresAt, new Date()),
      eq(users.status, "active"),
      isNotNull(users.emailVerifiedAt),
      or(eq(users.twoFactorEnabled, false), isNotNull(userSessions.secondFactorVerifiedAt)),
    )).limit(1),
    getMembership(db, workspaceId, userId),
  ]);
  return Boolean(session && role && checkPermission(role, "qr:read"));
}
