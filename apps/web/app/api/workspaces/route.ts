import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { createWorkspace, listForUser } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ workspaces: await listForUser(getDb(), user.id) });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  if (!body.name) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const ws = await createWorkspace(getDb(), body.name, user.id);
  return NextResponse.json({ id: ws.id, name: ws.name });
}
