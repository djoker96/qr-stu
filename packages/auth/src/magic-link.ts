import { eq, and, isNull } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { generateToken, hashToken, checkToken, type StoredToken } from "./tokens.ts";
import { invalidateAllSessions, createSession, type CreatedSession, type SessionContext } from "./session.ts";
import type { EmailSender } from "./email.ts";

export const MAGIC_LINK_TTL_MS = 15 * 60 * 1000; // 15'

// Request magic link — generic ok (anti-enumeration). Coexist với password.
export async function requestMagicLink(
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
    await db.insert(schema.magicLinkTokens).values({
      userId: user.id,
      tokenHash: hash,
      expiresAt: new Date(now.getTime() + MAGIC_LINK_TTL_MS),
    });
    await deps.email.sendMagicLink(e, raw);
  }
  return { ok: true };
}

export type MagicLinkResult =
  | { status: "ok"; session: CreatedSession }
  | { status: "invalid" | "expired" | "consumed" };

// Click link → token 1 lần → session. Cũng verify email nếu chưa.
export async function consumeMagicLink(
  db: Db,
  rawToken: string,
  ctx: SessionContext = {},
  now: Date = new Date(),
): Promise<MagicLinkResult> {
  const [row] = await db
    .select()
    .from(schema.magicLinkTokens)
    .where(eq(schema.magicLinkTokens.tokenHash, hashToken(rawToken)))
    .limit(1);

  const stored: StoredToken | null = row
    ? { tokenHash: row.tokenHash, expiresAt: row.expiresAt, consumedAt: row.consumedAt }
    : null;
  const status = checkToken(stored, rawToken, now);
  if (status !== "valid") return { status };

  const consumed = await db.transaction(async (tx) => {
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, row!.userId)).for("update");
    if (!user || user.status !== "active") return "invalid" as const;
    const changed = await tx.update(schema.magicLinkTokens).set({ consumedAt: now })
      .where(and(eq(schema.magicLinkTokens.id, row!.id), isNull(schema.magicLinkTokens.consumedAt)))
      .returning({ id: schema.magicLinkTokens.id });
    if (!changed.length) return "consumed" as const;
    if (!user.emailVerifiedAt) {
      await tx.update(schema.users).set({ emailVerifiedAt: now }).where(eq(schema.users.id, user.id));
      await invalidateAllSessions(tx, user.id);
    }
    return "ok" as const;
  });
  if (consumed !== "ok") return { status: consumed };

  const session = await createSession(db, row!.userId, ctx, now);
  return { status: "ok", session };
}
