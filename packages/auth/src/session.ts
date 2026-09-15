import { eq, and } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { generateToken, hashToken } from "./tokens.ts";

// Session DB-only, sliding 30 ngày (renew khi dùng).
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface SessionContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface CreatedSession {
  token: string; // raw — set vào cookie httpOnly, KHÔNG lưu DB
  sessionId: string;
  expiresAt: Date;
}

export interface ValidatedSession {
  userId: string;
  sessionId: string;
  expiresAt: Date;
}

export class SessionPolicyError extends Error {
  constructor(public status: "invalid" | "verification_required" | "needs_2fa", public userId: string) {
    super(status);
  }
}

export async function createSession(
  db: Db,
  userId: string,
  ctx: SessionContext = {},
  now: Date = new Date(),
  secondFactorVerified = false,
): Promise<CreatedSession> {
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, userId)).for("update");
    if (!user || user.status !== "active") throw new SessionPolicyError("invalid", userId);
    if (!user.emailVerifiedAt) throw new SessionPolicyError("verification_required", userId);
    if (user.twoFactorEnabled && !secondFactorVerified) throw new SessionPolicyError("needs_2fa", userId);
    const { raw, hash } = generateToken(32);
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
    const [row] = await tx
      .insert(schema.userSessions)
      .values({
        userId,
        tokenHash: hash,
        expiresAt,
        ipAddress: ctx.ipAddress ?? null,
        userAgent: ctx.userAgent ?? null,
      })
      .returning();
    return { token: raw, sessionId: row!.id, expiresAt };
  });
}

// Validate + sliding renewal. Hết hạn → xóa + trả null.
export async function validateSession(
  db: Db,
  rawToken: string,
  now: Date = new Date(),
): Promise<ValidatedSession | null> {
  const hash = hashToken(rawToken);
  const [row] = await db
    .select()
    .from(schema.userSessions)
    .where(eq(schema.userSessions.tokenHash, hash))
    .limit(1);
  if (!row) return null;
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, row.userId)).limit(1);
  if (row.expiresAt.getTime() <= now.getTime() || !user || user.status !== "active" || !user.emailVerifiedAt) {
    await db.delete(schema.userSessions).where(eq(schema.userSessions.id, row.id));
    return null;
  }
  // sliding: gia hạn về now + 30d
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await db
    .update(schema.userSessions)
    .set({ expiresAt })
    .where(eq(schema.userSessions.id, row.id));
  return { userId: row.userId, sessionId: row.id, expiresAt };
}

export async function invalidateSession(db: Db, rawToken: string): Promise<void> {
  await db
    .delete(schema.userSessions)
    .where(eq(schema.userSessions.tokenHash, hashToken(rawToken)));
}

export async function invalidateSessionById(
  db: Db,
  userId: string,
  sessionId: string,
): Promise<void> {
  await db
    .delete(schema.userSessions)
    .where(
      and(eq(schema.userSessions.id, sessionId), eq(schema.userSessions.userId, userId)),
    );
}

// Revoke tất cả session của user — gọi khi đổi password.
export async function invalidateAllSessions(db: Db, userId: string): Promise<void> {
  await db.delete(schema.userSessions).where(eq(schema.userSessions.userId, userId));
}

export async function listSessions(db: Db, userId: string) {
  return db
    .select()
    .from(schema.userSessions)
    .where(eq(schema.userSessions.userId, userId));
}
