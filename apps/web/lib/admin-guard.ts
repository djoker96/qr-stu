import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { validateSession } from "@qr/auth";
import { readSessionCookie } from "./auth/cookie.ts";

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  isAdmin: true;
  sessionId: string;
}

export class AdminUnauthorizedError extends Error {
  constructor() {
    super("admin_required");
    this.name = "AdminUnauthorizedError";
  }
}

/** Core (testable, no next/headers): token → AdminUser | null.
 *  Always re-reads isAdmin from DB — never trusts stale session data. */
export async function resolveAdminFromToken(
  db: ReturnType<typeof getDb>,
  token: string | null,
): Promise<AdminUser | null> {
  if (!token) return null;
  const session = await validateSession(db, token);
  if (!session) return null;

  const [user] = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      isAdmin: schema.users.isAdmin,
      status: schema.users.status,
    })
    .from(schema.users)
    .where(eq(schema.users.id, session.userId))
    .limit(1);

  if (!user) return null;
  const { status, ...rest } = user;
  if (status !== "active" || !user.isAdmin) return null;
  return { ...rest, isAdmin: true, sessionId: session.sessionId };
}

export async function getAdminUser(): Promise<AdminUser | null> {
  return resolveAdminFromToken(getDb(), await readSessionCookie());
}

/** Use in server pages — redirects to /login if not authenticated or not admin. */
export async function requireAdmin(): Promise<AdminUser> {
  const user = await getAdminUser();
  if (!user) redirect("/login");
  return user;
}

/** Use in API routes — throws instead of redirecting. */
export async function requireAdminOrThrow(): Promise<AdminUser> {
  const user = await getAdminUser();
  if (!user) throw new AdminUnauthorizedError();
  return user;
}
