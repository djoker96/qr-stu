// apps/web/app/api/workspaces/[id]/invites/route.ts
import { NextResponse } from "next/server";
import { and, eq, gte, isNull } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!(await getMembership(getDb(), id, user.id))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const now = new Date();
  const invites = await getDb()
    .select({
      id: schema.workspaceInvites.id,
      email: schema.workspaceInvites.email,
      role: schema.workspaceInvites.role,
      expiresAt: schema.workspaceInvites.expiresAt,
      createdAt: schema.workspaceInvites.createdAt,
    })
    .from(schema.workspaceInvites)
    .where(
      and(
        eq(schema.workspaceInvites.workspaceId, id),
        isNull(schema.workspaceInvites.consumedAt),
        gte(schema.workspaceInvites.expiresAt, now),
      ),
    )
    .orderBy(schema.workspaceInvites.createdAt);
  return NextResponse.json({ invites });
}
