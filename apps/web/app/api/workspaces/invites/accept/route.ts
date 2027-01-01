import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { acceptInvite } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { token?: string };
  if (!body.token) return NextResponse.json({ error: "invalid_input" }, { status: 400 });

  const r = await acceptInvite(getDb(), body.token, user.id, user.email);
  if (r.status === "ok") return NextResponse.json({ status: "ok", workspaceId: r.workspaceId });
  if (r.status === "seat_limit") return NextResponse.json({ status: r.status }, { status: 402 });
  if (r.status === "verification_required") return NextResponse.json({ status: r.status }, { status: 403 });
  return NextResponse.json({ status: r.status }, { status: 400 });
}
