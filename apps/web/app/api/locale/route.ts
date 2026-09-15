import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@qr/db";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import {
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  isLocale,
  type Locale,
} from "@/i18n/config.ts";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const localeValue = body && typeof body === "object" && !Array.isArray(body) && "locale" in body
    ? (body as { locale?: unknown }).locale
    : undefined;
  if (typeof localeValue !== "string" || !isLocale(localeValue)) {
    return NextResponse.json({ error: "invalid_locale" }, { status: 400 });
  }
  const locale = localeValue;

  const user = await getCurrentUser();
  if (user) {
    await getDb().update(schema.users).set({ locale }).where(eq(schema.users.id, user.id));
  }

  const response = NextResponse.json({ ok: true, locale });
  response.cookies.set(LOCALE_COOKIE, locale as Locale, {
    maxAge: LOCALE_COOKIE_MAX_AGE,
    path: "/",
    sameSite: "lax",
    secure: (process.env.PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_APP_URL)?.startsWith("https://")
      ?? process.env.NODE_ENV === "production",
  });
  return response;
}
