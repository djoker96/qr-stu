import { redirect } from "next/navigation";
import { getDb } from "@qr/db";
import { readSessionCookie } from "./auth/cookie.ts";
import { resolveUserFromToken } from "./auth-guard.ts";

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
  const user = await resolveUserFromToken(db, token);
  if (!user?.isAdmin) return null;
  return { id: user.id, email: user.email, name: user.name, isAdmin: true, sessionId: user.sessionId };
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
