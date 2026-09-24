import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { eq } from "drizzle-orm";
import { schema } from "@qr/db";
import { validateSession } from "@qr/auth";
import { headers } from "next/headers";
import { readManagerCookie } from "./auth/manager-cookie.ts";

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  isAdmin: true;
  sessionId: string;
}

export class AdminUnauthorizedError extends Error {
  constructor(public code: "unauthorized" | "forbidden" | "verification_required" | "mfa_required") {
    super(code);
    this.name = "AdminUnauthorizedError";
  }
}

export type AdminAccess =
  | { ok: true; user: AdminUser }
  | { ok: false; error: "unauthorized" | "forbidden" | "verification_required" | "mfa_required"; status: 401 | 403 };

export async function resolveAdminAccessFromToken(
  db: ReturnType<typeof getDb>,
  token: string | null,
): Promise<AdminAccess> {
  if (!token) return { ok: false, error: "unauthorized", status: 401 };
  const session = await validateSession(db, token);
  if (!session || session.scope !== "manager") return { ok: false, error: "unauthorized", status: 401 };
  const [user] = await db.select({
    id: schema.users.id, email: schema.users.email, name: schema.users.name,
    isAdmin: schema.users.isAdmin, emailVerifiedAt: schema.users.emailVerifiedAt,
    twoFactorEnabled: schema.users.twoFactorEnabled,
  }).from(schema.users).where(eq(schema.users.id, session.userId)).limit(1);
  if (!user) return { ok: false, error: "unauthorized", status: 401 };
  if (!user.emailVerifiedAt) return { ok: false, error: "verification_required", status: 403 };
  if (!user.isAdmin) return { ok: false, error: "forbidden", status: 403 };
  if (!user.twoFactorEnabled || !session.secondFactorVerifiedAt) return { ok: false, error: "mfa_required", status: 403 };
  const [factor] = await db.select({ confirmedAt: schema.twoFactorSecrets.confirmedAt })
    .from(schema.twoFactorSecrets).where(eq(schema.twoFactorSecrets.userId, user.id)).limit(1);
  if (!factor?.confirmedAt || session.secondFactorVerifiedAt < factor.confirmedAt) {
    return { ok: false, error: "mfa_required", status: 403 };
  }
  return { ok: true, user: { id: user.id, email: user.email, name: user.name, isAdmin: true, sessionId: session.sessionId } };
}

export function adminAccessResponse(access: Exclude<AdminAccess, { ok: true }>): NextResponse {
  return NextResponse.json({ error: access.error }, { status: access.status });
}

/** Core (testable, no next/headers): token → AdminUser | null.
 *  Always re-reads isAdmin from DB — never trusts stale session data. */
export async function resolveAdminFromToken(
  db: ReturnType<typeof getDb>,
  token: string | null,
): Promise<AdminUser | null> {
  const access = await resolveAdminAccessFromToken(db, token);
  return access.ok ? access.user : null;
}

export async function getAdminAccess(): Promise<AdminAccess> {
  if (process.env.PUBLIC_MANAGER_URL && (await headers()).get("x-surface") !== "manager") {
    return { ok: false, error: "forbidden", status: 403 };
  }
  return resolveAdminAccessFromToken(getDb(), await readManagerCookie());
}

export async function getAdminUser(): Promise<AdminUser | null> {
  const access = await getAdminAccess();
  return access.ok ? access.user : null;
}

/** Use in server pages — redirects to /login if not authenticated or not admin. */
export async function requireAdmin(): Promise<AdminUser> {
  const user = await getAdminUser();
  if (!user) redirect(process.env.PUBLIC_MANAGER_URL ? "/login" : "/manager-login");
  return user;
}

/** Use in API routes — throws instead of redirecting. */
export async function requireAdminOrThrow(): Promise<AdminUser> {
  const access = await getAdminAccess();
  if (!access.ok) throw new AdminUnauthorizedError(access.error);
  return access.user;
}
