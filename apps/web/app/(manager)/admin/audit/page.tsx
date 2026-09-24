import { requireAdmin } from "@/lib/admin-guard.ts";
import { getDb, schema } from "@qr/db";
import { desc, inArray, count, eq } from "drizzle-orm";
import { AdminAuditClient } from "./client.tsx";

export const metadata = { title: "Nhật ký quản trị" };

export interface AuditEntry {
  id: string;
  workspaceId: string | null;
  actorEmail: string;
  actorName: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; q?: string; page?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const db = getDb();

  const actionFilter = sp.action;
  const page = Math.max(1, Math.min(100000, Number.parseInt(sp.page ?? "1", 10) || 1));
  const limit = 50;
  const offset = (page - 1) * limit;

  // Build query conditions
  const conditions = actionFilter ? eq(schema.auditLogs.action, actionFilter) : undefined;

  const [rows, [totalRow]] = await Promise.all([
    db
      .select()
      .from(schema.auditLogs)
      .where(conditions)
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ c: count() }).from(schema.auditLogs).where(conditions),
  ]);

  // Resolve actor names
  const actorIds = [...new Set(rows.map((r) => r.actorUserId))];
  const actors = actorIds.length > 0
    ? await db
        .select({ id: schema.users.id, email: schema.users.email, name: schema.users.name })
        .from(schema.users)
        .where(inArray(schema.users.id, actorIds))
    : [];

  // Resolve workspace names
  const wsIds = [...new Set(rows.map((r) => r.workspaceId).filter((id): id is string => id !== null))];
  const workspaces = wsIds.length > 0
    ? await db
        .select({ id: schema.workspaces.id, name: schema.workspaces.name })
        .from(schema.workspaces)
        .where(inArray(schema.workspaces.id, wsIds))
    : [];

  const actorMap = new Map(actors.map((a) => [a.id, a]));
  const wsMap = new Map(workspaces.map((w) => [w.id, w]));

  const log: AuditEntry[] = rows.map((r) => ({
    id: r.id,
    workspaceId: r.workspaceId,
    actorEmail: actorMap.get(r.actorUserId)?.email ?? r.actorUserId,
    actorName: actorMap.get(r.actorUserId)?.name ?? null,
    action: r.action,
    targetType: r.targetType,
    targetId: r.targetId,
    metadata: r.metadata,
    createdAt: r.createdAt,
  }));

  const total = totalRow?.c ?? 0;

  // Get distinct actions for filter dropdown
  const allActions = await db
    .select({ action: schema.auditLogs.action })
    .from(schema.auditLogs)
    .groupBy(schema.auditLogs.action)
    .orderBy(schema.auditLogs.action);

  return (
    <AdminAuditClient
      log={log}
      total={total}
      page={page}
      limit={limit}
      actions={allActions.map((a) => a.action)}
      currentAction={actionFilter ?? null}
      actorMap={Object.fromEntries(actors.map((actor) => [actor.email, actor]))}
      wsMap={Object.fromEntries(wsMap)}
    />
  );
}
