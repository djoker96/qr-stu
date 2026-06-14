import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { updateProfile, type ProfileUpdate } from "@qr/auth";
import { getCurrentUser } from "@/lib/auth-guard.ts";

export const runtime = "nodejs";

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as ProfileUpdate;
  await updateProfile(getDb(), user.id, body);
  return NextResponse.json({ ok: true });
}
