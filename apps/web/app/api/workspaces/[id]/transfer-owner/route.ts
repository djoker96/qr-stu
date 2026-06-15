import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { transferOwner } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard";
import { workspaceErrorStatus } from "@/lib/workspace/deps";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { targetUserId?: string };
  if (!body.targetUserId) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    await transferOwner(getDb(), id, user.id, body.targetUserId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const mapped = workspaceErrorStatus(e);
    if (mapped) return NextResponse.json({ error: mapped.error }, { status: mapped.status });
    throw e;
  }
}
