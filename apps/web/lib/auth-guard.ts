import { cache } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { validateSession } from "@qr/auth";
import { readSessionCookie } from "./auth/cookie.ts";
import { safeReturnTo } from "./auth/return-to";
import { splitOrigins } from "./urls";

export interface CurrentUser {
  id: string;
  email: string;
  name: string | null;
  emailVerifiedAt: Date | null;
  twoFactorEnabled: boolean;
  isAdmin: boolean;
  locale: string | null;
  timezone: string | null;
  country: string | null;
  sessionId: string;
}

// Core thuần (testable, không phụ thuộc next/headers): token → user.
export async function resolveUserFromToken(
  db: ReturnType<typeof getDb>,
  token: string | null,
): Promise<CurrentUser | null> {
  if (!token) return null;
  const session = await validateSession(db, token);
  if (!session || session.scope !== "app") return null;

  const [user] = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      emailVerifiedAt: schema.users.emailVerifiedAt,
      twoFactorEnabled: schema.users.twoFactorEnabled,
      isAdmin: schema.users.isAdmin,
      locale: schema.users.locale,
      timezone: schema.users.timezone,
      country: schema.users.country,
      status: schema.users.status,
    })
    .from(schema.users)
    .where(eq(schema.users.id, session.userId))
    .limit(1);

  if (!user) return null;
  const { status, ...rest } = user;
  if (status !== "active") return null;
  return { ...rest, sessionId: session.sessionId };
}

// Đọc session cookie → validate → trả user (hoặc null). Dùng trong server component / route.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  return resolveUserFromToken(getDb(), await readSessionCookie());
});

// Bắt buộc đăng nhập — chưa login thì redirect /login.
export async function requireUser(redirectTo = "/login"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    const next = redirectTo === "/login" ? await requestReturnTo() : null;
    const preserveNext = next && (splitOrigins() || next.startsWith("/workspaces?createQr="));
    redirect(preserveNext ? `/login?next=${encodeURIComponent(safeReturnTo(next))}` : redirectTo);
  }
  return user;
}

async function requestReturnTo(): Promise<string | null> {
  const headersModule = await import("next/headers");
  const readHeaders = (headersModule as { headers?: () => Promise<Headers> }).headers;
  return typeof readHeaders === "function" ? (await readHeaders()).get("x-return-to") : null;
}
