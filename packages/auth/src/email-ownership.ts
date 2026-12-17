import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { invalidateAllSessions } from "./session.ts";

/** Internal: caller has validated mailbox proof and holds this user's row lock. */
export async function establishEmailOwnership(
  tx: Db,
  user: Pick<typeof schema.users.$inferSelect, "id" | "emailVerifiedAt" | "passwordHash">,
  now: Date,
) {
  if (user.emailVerifiedAt) {
    return { firstVerification: false, passwordSetupRequired: !user.passwordHash };
  }
  await tx.update(schema.users).set({ emailVerifiedAt: now, passwordHash: null }).where(eq(schema.users.id, user.id));
  await invalidateAllSessions(tx, user.id);
  for (const table of [schema.emailVerificationTokens, schema.magicLinkTokens, schema.passwordResetTokens]) {
    await tx.update(table).set({ consumedAt: now })
      .where(and(eq(table.userId, user.id), isNull(table.consumedAt)));
  }
  return { firstVerification: true, passwordSetupRequired: true };
}
