import { redirect } from "next/navigation";
import { and, desc, eq, gte, inArray, isNull } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getMembership, seatUsage, type MemberRole } from "@qr/workspace";
import { requireUser } from "@/lib/auth-guard.ts";
import MembersPanel from "./members.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function WorkspaceMembersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const db = getDb();

  const role = await getMembership(db, id, user.id);
  if (!role) redirect("/workspaces");

  const now = new Date();

  const [members, pendingInvites, auditRows] = await Promise.all([
    db
      .select({
        userId: schema.workspaceMembers.userId,
        role: schema.workspaceMembers.role,
        email: schema.users.email,
        name: schema.users.name,
        joinedAt: schema.workspaceMembers.createdAt,
      })
      .from(schema.workspaceMembers)
      .innerJoin(schema.users, eq(schema.workspaceMembers.userId, schema.users.id))
      .where(eq(schema.workspaceMembers.workspaceId, id))
      .orderBy(schema.workspaceMembers.createdAt),

    db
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
      .orderBy(schema.workspaceInvites.createdAt),

    db
      .select({
        id: schema.auditLogs.id,
        actorUserId: schema.auditLogs.actorUserId,
        action: schema.auditLogs.action,
        targetId: schema.auditLogs.targetId,
        metadata: schema.auditLogs.metadata,
        createdAt: schema.auditLogs.createdAt,
      })
      .from(schema.auditLogs)
      .where(eq(schema.auditLogs.workspaceId, id))
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(20),
  ]);

  // Ghế tính theo tài khoản chủ workspace, không đọc bảng plans (bảng đó không được seed).
  const { used: seatUsed, limit: seatLimit } = await seatUsage(db, id, now);

  const actorIds = [...new Set(auditRows.map((r) => r.actorUserId))];
  const actorEmails =
    actorIds.length === 0
      ? []
      : await db
          .select({ id: schema.users.id, email: schema.users.email })
          .from(schema.users)
          .where(inArray(schema.users.id, actorIds));
  const actorMap = new Map(actorEmails.map((a) => [a.id, a.email]));

  const auditLog = auditRows.map((r) => ({
    id: r.id,
    actorEmail: actorMap.get(r.actorUserId) ?? r.actorUserId,
    action: r.action,
    targetId: r.targetId,
    metadata: r.metadata as Record<string, unknown>,
    createdAt: r.createdAt,
  }));

  return (
    <div className="flex w-full max-w-[900px] flex-col gap-5 p-6 max-sm:p-4 min-w-0">
      <MembersPanel
        workspaceId={id}
        snapshot={now.getTime()}
        myRole={role as MemberRole}
        myUserId={user.id}
        members={members.map((m) => ({ ...m, role: m.role as MemberRole }))}
        pendingInvites={pendingInvites.map((i) => ({ ...i, role: i.role as MemberRole }))}
        seatUsed={seatUsed}
        seatLimit={seatLimit}
        auditLog={auditLog}
      />
    </div>
  );
}
