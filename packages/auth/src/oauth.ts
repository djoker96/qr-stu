import { eq, and } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { createSession, type CreatedSession, type SessionContext } from "./session.ts";

// Profile đã resolve từ provider (route gọi arctic; core nhận kết quả → dễ test).
export interface OAuthProfile {
  providerUserId: string;
  email: string;
  name?: string | null;
}

export interface OAuthResult {
  userId: string;
  session: CreatedSession;
  linked: boolean; // true nếu link vào user email sẵn có
  created: boolean; // true nếu tạo user mới
}

// Google callback: match oauth_accounts → match email (link) → tạo mới. Rồi cấp session.
export async function loginWithOAuthGoogle(
  db: Db,
  profile: OAuthProfile,
  ctx: SessionContext = {},
  now: Date = new Date(),
): Promise<OAuthResult> {
  const email = profile.email.trim().toLowerCase();

  // 1. đã có liên kết oauth
  const [acct] = await db
    .select()
    .from(schema.oauthAccounts)
    .where(
      and(
        eq(schema.oauthAccounts.provider, "google"),
        eq(schema.oauthAccounts.providerUserId, profile.providerUserId),
      ),
    )
    .limit(1);

  if (acct) {
    const session = await issue(db, acct.userId, ctx, now);
    return { userId: acct.userId, session, linked: false, created: false };
  }

  // 2. email trùng → link
  const [existing] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  if (existing) {
    await db
      .insert(schema.oauthAccounts)
      .values({ userId: existing.id, provider: "google", providerUserId: profile.providerUserId });
    const session = await issue(db, existing.id, ctx, now);
    return { userId: existing.id, session, linked: true, created: false };
  }

  // 3. tạo user mới — Google đã verify email
  const [user] = await db
    .insert(schema.users)
    .values({ email, name: profile.name ?? null, emailVerifiedAt: now })
    .returning({ id: schema.users.id });
  await db
    .insert(schema.oauthAccounts)
    .values({ userId: user!.id, provider: "google", providerUserId: profile.providerUserId });
  const session = await issue(db, user!.id, ctx, now);
  return { userId: user!.id, session, linked: false, created: true };
}

async function issue(db: Db, userId: string, ctx: SessionContext, now: Date) {
  const session = await createSession(db, userId, ctx, now);
  await db.insert(schema.loginHistory).values({
    userId,
    success: true,
    method: "oauth_google",
    ipAddress: ctx.ipAddress ?? null,
    userAgent: ctx.userAgent ?? null,
  });
  return session;
}
