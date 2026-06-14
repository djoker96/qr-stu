import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { inviteMember, removeMember, getMembership, type MemberRole } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getInviteEmailSender, workspaceErrorStatus } from "@/lib/workspace/deps.ts";

export const runtime = "nodejs";

// List members — bất kỳ member nào cũng xem được.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!(await getMembership(getDb(), id, user.id))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const members = await getDb()
    .select({
      userId: schema.workspaceMembers.userId,
      role: schema.workspaceMembers.role,
      email: schema.users.email,
    })
    .from(schema.workspaceMembers)
    .innerJoin(schema.users, eq(schema.workspaceMembers.userId, schema.users.id))
    .where(eq(schema.workspaceMembers.workspaceId, id));
  return NextResponse.json({ members });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { email?: string; role?: MemberRole };
  if (!body.email || !body.role) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    await requireMembership(user.id, id, "member:invite");
    const r = await inviteMember(getDb(), id, user.id, body.email, body.role, {
      email: getInviteEmailSender(),
    });
    return NextResponse.json({ ok: true, inviteId: r.inviteId });
  } catch (e) {
    const mapped = workspaceErrorStatus(e);
    if (mapped) return NextResponse.json({ error: mapped.error }, { status: mapped.status });
    throw e;
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { userId?: string };
  if (!body.userId) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    await requireMembership(user.id, id, "member:remove");
    await removeMember(getDb(), id, user.id, body.userId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const mapped = workspaceErrorStatus(e);
    if (mapped) return NextResponse.json({ error: mapped.error }, { status: mapped.status });
    throw e;
  }
}
