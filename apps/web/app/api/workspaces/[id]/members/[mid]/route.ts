import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { changeRole, type MemberRole } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { workspaceErrorStatus } from "@/lib/workspace/deps.ts";

export const runtime = "nodejs";

// [mid] = userId của thành viên. changeRole tự kiểm tra quyền actor.
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; mid: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, mid } = await params;
  const body = (await req.json().catch(() => ({}))) as { role?: MemberRole };
  if (!body.role) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    await requireMembership(user.id, id, "member:role");
    await changeRole(getDb(), id, user.id, mid, body.role);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const mapped = workspaceErrorStatus(e);
    if (mapped) return NextResponse.json({ error: mapped.error }, { status: mapped.status });
    throw e;
  }
}
