import { eq, and } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { createSession, type CreatedSession, type SessionContext } from "./session.ts";

// Only pass a profile verified against Google's userinfo endpoint.
export interface OAuthProfile { providerUserId: string; email: string; name?: string | null }
export interface OAuthResult { userId: string; session: CreatedSession; linked: boolean; created: boolean }
export class GoogleAccountError extends Error {}

function validateProfile(profile: OAuthProfile) {
  if (!profile.providerUserId || profile.providerUserId.length > 255 || !profile.email || profile.email.length > 254) {
    throw new GoogleAccountError("invalid_profile");
  }
  return profile.email.trim().toLowerCase();
}

export async function loginWithOAuthGoogle(db: Db, profile: OAuthProfile, ctx: SessionContext = {}, now = new Date()): Promise<OAuthResult> {
  const email = validateProfile(profile);
  return db.transaction(async (tx) => {
    const findAccount = () => tx.select().from(schema.oauthAccounts).where(and(
      eq(schema.oauthAccounts.provider, "google"), eq(schema.oauthAccounts.providerUserId, profile.providerUserId),
    )).limit(1);
    let [account] = await findAccount();
    let created = false;
    if (!account) {
      const [user] = await tx.insert(schema.users).values({ email, name: profile.name ?? null, emailVerifiedAt: now })
        .onConflictDoNothing().returning({ id: schema.users.id });
      if (!user) {
        // A concurrent first login may have completed the same Google identity.
        [account] = await findAccount();
        if (!account) throw new GoogleAccountError("account_exists");
      } else {
        [account] = await tx.insert(schema.oauthAccounts).values({
          userId: user.id, provider: "google", providerUserId: profile.providerUserId,
        }).onConflictDoNothing().returning();
        if (!account) throw new GoogleAccountError("google_already_linked");
        created = true;
      }
    }
    const session = await createSession(tx, account!.userId, ctx, now);
    await tx.insert(schema.loginHistory).values({
      userId: account!.userId, success: true, method: "oauth_google", ipAddress: ctx.ipAddress, userAgent: ctx.userAgent,
    });
    return { userId: account!.userId, session, linked: false, created };
  });
}

export async function linkGoogleAccount(db: Db, userId: string, sessionId: string, profile: OAuthProfile, now = new Date()): Promise<void> {
  const email = validateProfile(profile);
  await db.transaction(async (tx) => {
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, userId)).for("update");
    const [session] = await tx.select().from(schema.userSessions).where(and(
      eq(schema.userSessions.id, sessionId), eq(schema.userSessions.userId, userId),
    )).limit(1);
    if (!user || user.status !== "active" || !user.emailVerifiedAt || !session || session.expiresAt <= now) {
      throw new GoogleAccountError("link_session_expired");
    }
    if (email !== user.email) throw new GoogleAccountError("google_email_mismatch");
    await tx.insert(schema.oauthAccounts).values({ userId, provider: "google", providerUserId: profile.providerUserId }).onConflictDoNothing();
    const [account] = await tx.select().from(schema.oauthAccounts).where(and(
      eq(schema.oauthAccounts.provider, "google"), eq(schema.oauthAccounts.providerUserId, profile.providerUserId),
    )).limit(1);
    if (account?.userId !== userId) throw new GoogleAccountError("google_already_linked");
  });
}
