import { eq, and, inArray, sql } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import type { MemberRole } from "./permissions.ts";

export class NotMemberError extends Error {
  constructor(public workspaceId: string, public userId: string) {
    super("user không phải thành viên workspace");
    this.name = "NotMemberError";
  }
}

export class WorkspaceNameError extends Error {
  constructor() {
    super("tên workspace không được để trống");
    this.name = "WorkspaceNameError";
  }
}

export function validateWorkspaceName(name: string): string {
  const normalized = name.trim();
  if (!normalized) throw new WorkspaceNameError();
  return normalized;
}

export class WorkspaceHasActiveSubError extends Error {
  constructor(public workspaceId: string) {
    super("không thể xóa workspace còn subscription active");
    this.name = "WorkspaceHasActiveSubError";
  }
}

// Tạo workspace + membership owner (atomic).
export async function createWorkspace(db: Db, name: string, ownerId: string) {
  return db.transaction(async (tx) => {
    const [ws] = await tx
      .insert(schema.workspaces)
      .values({ name, ownerId })
      .returning();
    await tx
      .insert(schema.workspaceMembers)
      .values({ workspaceId: ws!.id, userId: ownerId, role: "owner" });
    return ws!;
  });
}

export async function renameWorkspace(db: Db, workspaceId: string, name: string) {
  await db
    .update(schema.workspaces)
    .set({ name: validateWorkspaceName(name) })
    .where(eq(schema.workspaces.id, workspaceId));
}

export async function setLogo(db: Db, workspaceId: string, logoUrl: string | null) {
  await db.update(schema.workspaces).set({ logoUrl }).where(eq(schema.workspaces.id, workspaceId));
}

// Danh sách workspace user là thành viên + role.
export async function listForUser(db: Db, userId: string) {
  return db
    .select({
      id: schema.workspaces.id,
      name: schema.workspaces.name,
      logoUrl: schema.workspaces.logoUrl,
      ownerId: schema.workspaces.ownerId,
      role: schema.workspaceMembers.role,
    })
    .from(schema.workspaceMembers)
    .innerJoin(schema.workspaces, eq(schema.workspaceMembers.workspaceId, schema.workspaces.id))
    .where(eq(schema.workspaceMembers.userId, userId));
}

// Nền isolation: trả role nếu là member, else null.
export async function getMembership(
  db: Db,
  workspaceId: string,
  userId: string,
): Promise<MemberRole | null> {
  const [m] = await db
    .select({ role: schema.workspaceMembers.role })
    .from(schema.workspaceMembers)
    .where(
      and(
        eq(schema.workspaceMembers.workspaceId, workspaceId),
        eq(schema.workspaceMembers.userId, userId),
      ),
    )
    .limit(1);
  return m?.role ?? null;
}

export async function assertMember(
  db: Db,
  workspaceId: string,
  userId: string,
): Promise<MemberRole> {
  const role = await getMembership(db, workspaceId, userId);
  if (!role) throw new NotMemberError(workspaceId, userId);
  return role;
}

// Xóa workspace — chặn nếu còn subscription đang ràng buộc tiền.
export async function deleteWorkspace(db: Db, workspaceId: string) {
  const active = await db
    .select({ id: schema.subscriptions.id })
    .from(schema.subscriptions)
    .where(
      and(
        eq(schema.subscriptions.workspaceId, workspaceId),
        inArray(schema.subscriptions.status, ["active", "grace", "past_due"]),
      ),
    )
    .limit(1);
  if (active.length > 0) throw new WorkspaceHasActiveSubError(workspaceId);
  await db.delete(schema.workspaces).where(eq(schema.workspaces.id, workspaceId));
}

// The user row serializes onboarding across verification and all login methods.
export async function ensurePersonalWorkspace(db: Db, userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`workspace-quota:${userId}`}, 0))`);
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, userId)).for("update");
    if (!user || user.status !== "active") return;
    if ((await listForUser(tx, userId)).length === 0) {
      await createWorkspace(tx, `${user.email.split("@")[0]}'s workspace`, userId);
    }
  });
}
