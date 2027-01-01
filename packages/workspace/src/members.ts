import { eq, and, isNull, inArray } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import {
  accountSeatCount,
  canInviteMember,
  getLimits,
  ownerOfWorkspace,
  workspaceAccountTier,
  type PlanLimits,
} from "@qr/billing-core";
import { generateToken, hashToken, checkToken, type StoredToken } from "@qr/auth";
import { requirePermission, type MemberRole } from "./permissions.ts";
import { assertMember } from "./workspace.ts";
import { recordAudit } from "./audit.ts";

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày
const DEFAULT_SEATS = 1;
const ELEVATED: MemberRole[] = ["owner", "admin"];

// Email gửi lời mời — inject fake khi test.
export interface InviteEmailSender {
  sendInvite(to: string, rawToken: string, workspaceName: string): Promise<void>;
}

export class SeatLimitError extends Error {
  constructor(public workspaceId: string, public limit: number) {
    super("vượt giới hạn ghế (seat) của gói");
    this.name = "SeatLimitError";
  }
}

export type AcceptResult =
  | { status: "ok"; workspaceId: string; role: MemberRole }
  | { status: "invalid" | "expired" | "consumed" | "email_mismatch" | "verification_required" | "seat_limit" };

// teamSeats hiệu lực = gói của TÀI KHOẢN chủ workspace (mặc định free).
// Ghế đã dùng cũng tính theo tài khoản: member + invite pending trên mọi workspace user đó sở hữu.
export async function seatUsage(
  db: Db,
  workspaceId: string,
  now: Date = new Date(),
): Promise<{ used: number; limit: number; limits: PlanLimits }> {
  const limits = getLimits(await workspaceAccountTier(db, workspaceId, now));
  const ownerId = await ownerOfWorkspace(db, workspaceId);
  const used = ownerId ? await accountSeatCount(db, ownerId, now) : DEFAULT_SEATS;
  return { used, limit: limits.teamSeats, limits };
}

export async function inviteMember(
  db: Db,
  workspaceId: string,
  inviterId: string,
  email: string,
  role: MemberRole,
  deps: { email: InviteEmailSender; now?: Date },
) {
  const now = deps.now ?? new Date();
  const inviterRole = await assertMember(db, workspaceId, inviterId);
  requirePermission(inviterRole, "member:invite");
  if (ELEVATED.includes(role) && inviterRole !== "owner") {
    throw new PrivilegeError();
  }
  const { used, limit, limits } = await seatUsage(db, workspaceId, now);
  if (!canInviteMember(used, limits)) {
    throw new SeatLimitError(workspaceId, limit);
  }

  const e = email.trim().toLowerCase();
  const { raw, hash } = generateToken(32);
  const [invite] = await db
    .insert(schema.workspaceInvites)
    .values({
      workspaceId,
      email: e,
      role,
      tokenHash: hash,
      invitedBy: inviterId,
      expiresAt: new Date(now.getTime() + INVITE_TTL_MS),
    })
    .returning({ id: schema.workspaceInvites.id });

  const [ws] = await db
    .select({ name: schema.workspaces.name })
    .from(schema.workspaces)
    .where(eq(schema.workspaces.id, workspaceId))
    .limit(1);
  await deps.email.sendInvite(e, raw, ws?.name ?? "");
  await recordAudit(db, {
    workspaceId,
    actorUserId: inviterId,
    action: "member:invite",
    targetType: "email",
    targetId: e,
    metadata: { role },
  });
  return { inviteId: invite!.id };
}

// Accept: consume atomic + khớp email + tạo membership.
export async function acceptInvite(
  db: Db,
  rawToken: string,
  userId: string,
  userEmail: string,
  now: Date = new Date(),
): Promise<AcceptResult> {
  const [user] = await db.select({ emailVerifiedAt: schema.users.emailVerifiedAt })
    .from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!user?.emailVerifiedAt) return { status: "verification_required" };

  const [row] = await db
    .select()
    .from(schema.workspaceInvites)
    .where(eq(schema.workspaceInvites.tokenHash, hashToken(rawToken)))
    .limit(1);

  const stored: StoredToken | null = row
    ? { tokenHash: row.tokenHash, expiresAt: row.expiresAt, consumedAt: row.consumedAt }
    : null;
  const status = checkToken(stored, rawToken, now);
  if (status !== "valid") return { status };

  if (row!.email !== userEmail.trim().toLowerCase()) return { status: "email_mismatch" };

  return db.transaction(async (tx) => {
    // Pending invitations already count toward the seat limit.
    const { used, limit } = await seatUsage(tx, row!.workspaceId, now);
    if (limit >= 0 && used > limit) return { status: "seat_limit" as const };
    const consumed = await tx
      .update(schema.workspaceInvites)
      .set({ consumedAt: now })
      .where(
        and(
          eq(schema.workspaceInvites.id, row!.id),
          isNull(schema.workspaceInvites.consumedAt),
        ),
      )
      .returning({ id: schema.workspaceInvites.id });
    if (consumed.length === 0) return { status: "consumed" as const };

    await tx
      .insert(schema.workspaceMembers)
      .values({ workspaceId: row!.workspaceId, userId, role: row!.role })
      .onConflictDoUpdate({
        target: [schema.workspaceMembers.workspaceId, schema.workspaceMembers.userId],
        set: { role: row!.role },
      });
    await recordAudit(tx as unknown as Db, {
      workspaceId: row!.workspaceId,
      actorUserId: userId,
      action: "member:accept",
      targetType: "user",
      targetId: userId,
      metadata: { role: row!.role },
    });
    return { status: "ok" as const, workspaceId: row!.workspaceId, role: row!.role };
  });
}

export async function revokeInvite(db: Db, inviteId: string) {
  await db.delete(schema.workspaceInvites).where(eq(schema.workspaceInvites.id, inviteId));
}

// ---------- Task 6: role / remove / transfer ----------

export class LastOwnerError extends Error {
  constructor(public workspaceId: string) {
    super("không thể hạ/xóa owner cuối cùng");
    this.name = "LastOwnerError";
  }
}

export class PrivilegeError extends Error {
  constructor() {
    super("chỉ owner mới được gán/gỡ role owner|admin");
    this.name = "PrivilegeError";
  }
}

// Lock owners for the last-owner check, then affected members against concurrent invite acceptance.
async function lockOwners(tx: Db, workspaceId: string, userIds: string[]): Promise<number> {
  const rows = await tx
    .select({ id: schema.workspaceMembers.id })
    .from(schema.workspaceMembers)
    .where(
      and(
        eq(schema.workspaceMembers.workspaceId, workspaceId),
        eq(schema.workspaceMembers.role, "owner"),
      ),
    )
    .for("update");
  await tx.select({ id: schema.workspaceMembers.id }).from(schema.workspaceMembers)
    .where(and(eq(schema.workspaceMembers.workspaceId, workspaceId), inArray(schema.workspaceMembers.userId, userIds)))
    .orderBy(schema.workspaceMembers.id)
    .for("update");
  return rows.length;
}

// Đổi role 1 thành viên. actor cần member:role; chỉ owner đụng tới owner|admin; không hạ owner cuối.
export async function changeRole(
  db: Db,
  workspaceId: string,
  actorId: string,
  targetUserId: string,
  newRole: MemberRole,
) {
  await db.transaction(async (tx) => {
    const owners = await lockOwners(tx as unknown as Db, workspaceId, [actorId, targetUserId]);
    const actorRole = await assertMember(tx as unknown as Db, workspaceId, actorId);
    requirePermission(actorRole, "member:role");
    const targetRole = await assertMember(tx as unknown as Db, workspaceId, targetUserId);
    if ((ELEVATED.includes(newRole) || ELEVATED.includes(targetRole)) && actorRole !== "owner") {
      throw new PrivilegeError();
    }
    if (targetRole === "owner" && newRole !== "owner" && owners <= 1) {
      throw new LastOwnerError(workspaceId);
    }
    await tx
      .update(schema.workspaceMembers)
      .set({ role: newRole })
      .where(
        and(
          eq(schema.workspaceMembers.workspaceId, workspaceId),
          eq(schema.workspaceMembers.userId, targetUserId),
        ),
      );
    await recordAudit(tx as unknown as Db, {
      workspaceId,
      actorUserId: actorId,
      action: "member:role",
      targetType: "user",
      targetId: targetUserId,
      metadata: { from: targetRole, to: newRole },
    });
  });
}

export async function removeMember(
  db: Db,
  workspaceId: string,
  actorId: string,
  targetUserId: string,
) {
  await db.transaction(async (tx) => {
    const owners = await lockOwners(tx as unknown as Db, workspaceId, [actorId, targetUserId]);
    // Re-read roles after taking the same lock used by role changes.
    const actorRole = await assertMember(tx as unknown as Db, workspaceId, actorId);
    requirePermission(actorRole, "member:remove");
    const targetRole = await assertMember(tx as unknown as Db, workspaceId, targetUserId);
    if (ELEVATED.includes(targetRole) && actorRole !== "owner") throw new PrivilegeError();
    if (targetRole === "owner" && owners <= 1) throw new LastOwnerError(workspaceId);
    await tx
      .delete(schema.workspaceMembers)
      .where(
        and(
          eq(schema.workspaceMembers.workspaceId, workspaceId),
          eq(schema.workspaceMembers.userId, targetUserId),
        ),
      );
    await recordAudit(tx as unknown as Db, {
      workspaceId,
      actorUserId: actorId,
      action: "member:remove",
      targetType: "user",
      targetId: targetUserId,
    });
  });
}

// Chuyển quyền owner: owner cũ → admin, target → owner (atomic).
export async function transferOwner(
  db: Db,
  workspaceId: string,
  currentOwnerId: string,
  targetUserId: string,
) {
  const ownerRole = await assertMember(db, workspaceId, currentOwnerId);
  if (ownerRole !== "owner") throw new PrivilegeError();
  await assertMember(db, workspaceId, targetUserId); // target phải là member

  await db.transaction(async (tx) => {
    await tx
      .update(schema.workspaceMembers)
      .set({ role: "admin" })
      .where(
        and(
          eq(schema.workspaceMembers.workspaceId, workspaceId),
          eq(schema.workspaceMembers.userId, currentOwnerId),
        ),
      );
    await tx
      .update(schema.workspaceMembers)
      .set({ role: "owner" })
      .where(
        and(
          eq(schema.workspaceMembers.workspaceId, workspaceId),
          eq(schema.workspaceMembers.userId, targetUserId),
        ),
      );
    // workspaces.ownerId cập nhật theo owner mới
    await tx
      .update(schema.workspaces)
      .set({ ownerId: targetUserId })
      .where(eq(schema.workspaces.id, workspaceId));
    await recordAudit(tx as unknown as Db, {
      workspaceId,
      actorUserId: currentOwnerId,
      action: "member:transfer_owner",
      targetType: "user",
      targetId: targetUserId,
    });
  });
}
