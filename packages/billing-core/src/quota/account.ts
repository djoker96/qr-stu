// Hạn mức tính theo TÀI KHOẢN, không theo workspace.
// "Tài khoản" = chủ sở hữu workspace (workspaces.ownerId). Subscription vẫn gắn workspace,
// nên tier của tài khoản = tier CAO NHẤT trong các workspace user đó sở hữu.
import { and, count, eq, gt, inArray, isNull, ne, sum } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { getLimits, tierRank, type PlanLimits, type Tier } from "../plans.ts";
import { grantsAccess } from "../subscription/state-machine.ts";

export interface AccountUsage {
  workspaces: number;
  qrTotal: number;
  campaigns: number;
  scans: number;
  seats: number;
}

export function periodOf(date: Date = new Date()): string {
  return date.toISOString().slice(0, 7); // YYYY-MM
}

export async function ownerOfWorkspace(db: Db, workspaceId: string): Promise<string | null> {
  const [ws] = await db
    .select({ ownerId: schema.workspaces.ownerId })
    .from(schema.workspaces)
    .where(eq(schema.workspaces.id, workspaceId))
    .limit(1);
  return ws?.ownerId ?? null;
}

export async function accountWorkspaceIds(db: Db, userId: string): Promise<string[]> {
  const rows = await db
    .select({ id: schema.workspaces.id })
    .from(schema.workspaces)
    .where(eq(schema.workspaces.ownerId, userId));
  return rows.map((r) => r.id);
}

export interface AccountPlan {
  tier: Tier;
  trial: "eligible" | "active" | "expired" | null;
  endsAt: Date | null;
  convertedAt?: Date | null;
}

export async function accountPlan(db: Db, userId: string, now = new Date()): Promise<AccountPlan> {
  const { users, workspaces, subscriptions: sub } = schema;
  const rows = await db
    .select({
      startedAt: users.proTrialStartedAt, endsAt: users.proTrialEndsAt, convertedAt: users.proTrialConvertedAt,
      tier: sub.planTier, status: sub.status, currentPeriodEnd: sub.currentPeriodEnd,
      graceEndsAt: sub.graceEndsAt, paymentProvider: sub.paymentProvider, cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    })
    .from(users)
    .leftJoin(workspaces, eq(workspaces.ownerId, users.id))
    .leftJoin(sub, eq(sub.workspaceId, workspaces.id))
    .where(eq(users.id, userId));

  let best: Tier = "free";
  for (const r of rows) {
    if (r.tier && tierRank(r.tier) > tierRank(best) && grantsAccess(r, now)) best = r.tier;
  }
  const user = rows[0];
  if (best !== "free" || !user || user.convertedAt) return { tier: best, trial: null, endsAt: null, convertedAt: user?.convertedAt };
  if (!user.startedAt) return { tier: "free", trial: "eligible", endsAt: null };
  const active = user.startedAt <= now && user.endsAt && user.endsAt > now;
  return { tier: active ? "pro" : "free", trial: active ? "active" : "expired", endsAt: user.endsAt };
}

export async function accountTier(db: Db, userId: string, now = new Date()): Promise<Tier> {
  return (await accountPlan(db, userId, now)).tier;
}

export async function startProTrial(db: Db, userId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const { users } = schema;
    const [user] = await tx.select({
      verified: users.emailVerifiedAt, started: users.proTrialStartedAt, status: users.status,
    }).from(users).where(eq(users.id, userId)).for("update");
    if (!user || user.status !== "active" || !user.verified) return { status: "verification_required" } as const;
    if (user.started) return { status: "already_used" } as const;
    if (await accountTier(tx, userId, now) !== "free") return { status: "paid_plan" } as const;
    const endsAt = new Date(+now + 14 * 86_400_000);
    await tx.update(users).set({ proTrialStartedAt: now, proTrialEndsAt: endsAt }).where(eq(users.id, userId));
    await tx.insert(schema.proTrialEvents).values({ userId, kind: "pro_trial_started", occurredAt: now });
    return { status: "active", tier: "pro", endsAt } as const;
  });
}

// Tier áp dụng cho một workspace = tier của tài khoản chủ sở hữu.
export async function workspaceAccountTier(db: Db, workspaceId: string, now = new Date()): Promise<Tier> {
  const ownerId = await ownerOfWorkspace(db, workspaceId);
  if (!ownerId) return "free";
  return accountTier(db, ownerId, now);
}

export async function accountLimits(db: Db, userId: string): Promise<PlanLimits> {
  return getLimits(await accountTier(db, userId));
}

// ---------- Đếm từng chiều ----------

async function countRows(db: Db, table: any, where: any): Promise<number> {
  const rows = await db.select({ id: table.id }).from(table).where(where);
  return rows.length;
}

export async function accountWorkspaceCount(db: Db, userId: string): Promise<number> {
  return (await accountWorkspaceIds(db, userId)).length;
}

// QR "sống" (không archived), không phân biệt tĩnh/động.
export async function accountQrCount(db: Db, userId: string): Promise<number> {
  const ids = await accountWorkspaceIds(db, userId);
  if (ids.length === 0) return 0;
  const [row] = await db
    .select({ c: count() })
    .from(schema.qrCodes)
    .where(and(inArray(schema.qrCodes.workspaceId, ids), ne(schema.qrCodes.status, "archived")));
  return row?.c ?? 0;
}

export async function accountCampaignCount(db: Db, userId: string): Promise<number> {
  const ids = await accountWorkspaceIds(db, userId);
  if (ids.length === 0) return 0;
  return countRows(db, schema.campaigns, inArray(schema.campaigns.workspaceId, ids));
}

export async function accountScanCount(
  db: Db,
  userId: string,
  period: string = periodOf(),
): Promise<number> {
  const ids = await accountWorkspaceIds(db, userId);
  if (ids.length === 0) return 0;
  const [row] = await db
    .select({ total: sum(schema.usageCounters.scanCount) })
    .from(schema.usageCounters)
    .where(
      and(
        inArray(schema.usageCounters.workspaceId, ids),
        eq(schema.usageCounters.period, period),
      ),
    );
  return Number(row?.total ?? 0);
}

// Ghế đã dùng = số user khác nhau là member của workspace user sở hữu + invite còn hiệu lực.
export async function accountSeatCount(
  db: Db,
  userId: string,
  now: Date = new Date(),
): Promise<number> {
  const ids = await accountWorkspaceIds(db, userId);
  if (ids.length === 0) return 0;
  const members = await db
    .select({ userId: schema.workspaceMembers.userId })
    .from(schema.workspaceMembers)
    .where(inArray(schema.workspaceMembers.workspaceId, ids));
  const invites = await db
    .select({ email: schema.workspaceInvites.email })
    .from(schema.workspaceInvites)
    .where(
      and(
        inArray(schema.workspaceInvites.workspaceId, ids),
        isNull(schema.workspaceInvites.consumedAt),
        gt(schema.workspaceInvites.expiresAt, now),
      ),
    );
  const uniqueMembers = new Set(members.map((m) => m.userId));
  const uniqueInvites = new Set(invites.map((i) => i.email));
  return uniqueMembers.size + uniqueInvites.size;
}

// Toàn bộ usage của tài khoản — dùng cho dashboard/billing, không dùng trong hot path.
export async function accountUsage(
  db: Db,
  userId: string,
  period: string = periodOf(),
): Promise<AccountUsage> {
  const [workspaces, qrTotal, campaigns, scans, seats] = await Promise.all([
    accountWorkspaceCount(db, userId),
    accountQrCount(db, userId),
    accountCampaignCount(db, userId),
    accountScanCount(db, userId, period),
    accountSeatCount(db, userId),
  ]);
  return { workspaces, qrTotal, campaigns, scans, seats };
}
