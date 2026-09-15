import { cookies } from "next/headers";
import { PENDING_2FA_COOKIE } from "@/lib/auth/complete";
import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { invalidateSession } from "@qr/auth";
import { readSessionCookie, clearSessionCookie } from "@/lib/auth/cookie.ts";

export const runtime = "nodejs";

export async function POST() {
  const token = await readSessionCookie();
  if (token) {
    await invalidateSession(getDb(), token);
    await clearSessionCookie();
  }
  (await cookies()).delete(PENDING_2FA_COOKIE);
  return NextResponse.json({ ok: true });
}
