// Hạn mức tính theo TÀI KHOẢN, không theo workspace.
// "Tài khoản" = chủ sở hữu workspace (workspaces.ownerId). Subscription vẫn gắn workspace,
// nên tier của tài khoản = tier CAO NHẤT trong các workspace user đó sở hữu.
import { and, eq, gt, inArray, isNull, ne, sum } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { getLimits, tierRank, type PlanLimits, type Tier } from "../plans.ts";

export interface AccountUsage {
  workspaces: number;
  qrTotal: number;
  dynamicQr: number;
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

// Tier cao nhất trong các workspace user sở hữu (mặc định free).
export async function accountTier(db: Db, userId: string): Promise<Tier> {
  const rows = await db
    .select({ tier: schema.subscriptions.planTier })
    .from(schema.subscriptions)
    .innerJoin(schema.workspaces, eq(schema.workspaces.id, schema.subscriptions.workspaceId))
    .where(eq(schema.workspaces.ownerId, userId));

  let best: Tier = "free";
  for (const r of rows) {
    const t = (r.tier as Tier) ?? "free";
    if (tierRank(t) > tierRank(best)) best = t;
  }
  return best;
}

// Tier áp dụng cho một workspace = tier của tài khoản chủ sở hữu.
export async function workspaceAccountTier(db: Db, workspaceId: string): Promise<Tier> {
  const ownerId = await ownerOfWorkspace(db, workspaceId);
  if (!ownerId) return "free";
  return accountTier(db, ownerId);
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

// QR "sống" (không archived) — khớp semantics quota cũ của qr-core.
export async function accountQrCounts(
  db: Db,
  userId: string,
): Promise<{ total: number; dynamic: number }> {
  const ids = await accountWorkspaceIds(db, userId);
  if (ids.length === 0) return { total: 0, dynamic: 0 };
  const rows = await db
    .select({ type: schema.qrCodes.type })
    .from(schema.qrCodes)
    .where(and(inArray(schema.qrCodes.workspaceId, ids), ne(schema.qrCodes.status, "archived")));
  return {
    total: rows.length,
    dynamic: rows.filter((r) => r.type === "dynamic").length,
  };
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
  const [workspaces, qr, campaigns, scans, seats] = await Promise.all([
    accountWorkspaceCount(db, userId),
    accountQrCounts(db, userId),
    accountCampaignCount(db, userId),
    accountScanCount(db, userId, period),
    accountSeatCount(db, userId),
  ]);
  return { workspaces, qrTotal: qr.total, dynamicQr: qr.dynamic, campaigns, scans, seats };
}
