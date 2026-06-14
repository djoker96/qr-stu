import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { listUserSessions, revokeSession } from "@qr/auth";
import { getCurrentUser } from "@/lib/auth-guard.ts";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sessions = await listUserSessions(getDb(), user.id, user.sessionId);
  return NextResponse.json({ sessions });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { sessionId?: string };
  if (!body.sessionId) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  await revokeSession(getDb(), user.id, body.sessionId);
  return NextResponse.json({ ok: true });
}
