import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { revokeInvite } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard";
import { requireMembership } from "@/lib/workspace-guard";
import { workspaceErrorStatus } from "@/lib/workspace/deps";

export const runtime = "nodejs";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; inviteId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, inviteId } = await params;
  try {
    await requireMembership(user.id, id, "member:invite");
    const [invite] = await getDb()
      .select({ id: schema.workspaceInvites.id })
      .from(schema.workspaceInvites)
      .where(
        and(
          eq(schema.workspaceInvites.id, inviteId),
          eq(schema.workspaceInvites.workspaceId, id),
        ),
      )
      .limit(1);
    if (!invite) return NextResponse.json({ error: "not_found" }, { status: 404 });
    await revokeInvite(getDb(), inviteId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const mapped = workspaceErrorStatus(e);
    if (mapped) return NextResponse.json({ error: mapped.error }, { status: mapped.status });
    throw e;
  }
}
