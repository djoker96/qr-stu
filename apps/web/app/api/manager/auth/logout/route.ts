import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { invalidateSession } from "@qr/auth";
import { readManagerCookie, clearManagerCookie } from "@/lib/auth/manager-cookie";

export const runtime = "nodejs";

export async function POST() {
  const token = await readManagerCookie();
  if (token) await invalidateSession(getDb(), token);
  await clearManagerCookie();
  return NextResponse.json({ ok: true });
}
