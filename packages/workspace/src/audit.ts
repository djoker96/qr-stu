import { eq, desc } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";

export interface AuditInput {
  workspaceId: string;
  actorUserId: string;
  action: string; // vd 'member:invite', 'member:role', 'workspace:rename'
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}

// Chấp nhận tx hoặc db — gọi trong cùng transaction mutation để audit nhất quán.
export async function recordAudit(db: Db, input: AuditInput): Promise<void> {
  await db.insert(schema.auditLogs).values({
    workspaceId: input.workspaceId,
    actorUserId: input.actorUserId,
    action: input.action,
    targetType: input.targetType ?? null,
    targetId: input.targetId ?? null,
    metadata: input.metadata ?? {},
  });
}

export async function listAudit(db: Db, workspaceId: string, limit = 50) {
  return db
    .select()
    .from(schema.auditLogs)
    .where(eq(schema.auditLogs.workspaceId, workspaceId))
    .orderBy(desc(schema.auditLogs.createdAt))
    .limit(limit);
}
