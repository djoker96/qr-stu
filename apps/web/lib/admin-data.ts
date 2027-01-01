import { desc, sql, count, eq, ilike, or, and, gte, lte, lt } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { accountTier, accountUsage, periodOf, getLimits } from "@qr/billing-core";

type Db = ReturnType<typeof getDb>;

// ── System Stats ──────────────────────────────────────────────
export async function getTrialStats(db: Db, now = new Date()) {
  const { users } = schema;
  const [row] = await db.select({
    started: count(),
    active: sql<number>`count(*) filter (where ${users.proTrialConvertedAt} is null and ${users.proTrialEndsAt} > ${now.toISOString()})`.mapWith(Number),
    converted: count(users.proTrialConvertedAt),
  }).from(users).where(sql`${users.proTrialStartedAt} is not null and ${users.status} != 'deleted'`);
  const { started, active, converted } = row!;
  return { started, active, converted, expired: started - active - converted,
    conversionRate: started ? Math.round(converted / started * 1000) / 10 : 0 };
}

export async function getSystemStats(db: Db) {
  const d30 = new Date(Date.now() - 30 * 86_400_000);

  const [[u], [ws], [qr], [sc], [u30], [sc30]] = await Promise.all([
    db.select({ c: count() }).from(schema.users).where(
      sql`${schema.users.status} != 'deleted'`
    ),
    db.select({ c: count() }).from(schema.workspaces),
    db.select({ c: count() }).from(schema.qrCodes),
    db.select({ c: count() }).from(schema.qrScanEvents),
    db.select({ c: count() }).from(schema.users).where(
      and(
        sql`${schema.users.status} != 'deleted'`,
        gte(schema.users.createdAt, d30),
      )
    ),
    db.select({ c: count() }).from(schema.qrScanEvents).where(
      gte(schema.qrScanEvents.scannedAt, d30)
    ),
  ]);

  return {
    totalUsers: u!.c,
    totalWorkspaces: ws!.c,
    totalQrCodes: qr!.c,
    totalScans: sc!.c,
    newUsers30d: u30!.c,
    newScans30d: sc30!.c,
  };
}

export async function getSubscriptionsByTier(db: Db) {
  return db
    .select({ tier: schema.subscriptions.planTier, count: count() })
    .from(schema.subscriptions)
    .where(eq(schema.subscriptions.status, "active"))
    .groupBy(schema.subscriptions.planTier);
}

export async function getAdminAlerts(db: Db) {
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 86_400_000);
  const staleAt = new Date(now.getTime() - 30 * 60_000);
  const [expiring, overdue, pending, [flagCount], owners] = await Promise.all([
    db.select({ workspaceId: schema.subscriptions.workspaceId, tier: schema.subscriptions.planTier, periodEnd: schema.subscriptions.currentPeriodEnd })
      .from(schema.subscriptions).where(and(eq(schema.subscriptions.status, "active"), gte(schema.subscriptions.currentPeriodEnd, now), lte(schema.subscriptions.currentPeriodEnd, nextWeek)))
      .orderBy(schema.subscriptions.currentPeriodEnd).limit(50),
    db.select({ workspaceId: schema.subscriptions.workspaceId, status: schema.subscriptions.status, periodEnd: schema.subscriptions.currentPeriodEnd })
      .from(schema.subscriptions).where(sql`${schema.subscriptions.status} in ('past_due', 'grace', 'expired')`)
      .orderBy(desc(schema.subscriptions.updatedAt)).limit(50),
    db.select({ workspaceId: schema.paymentSessions.workspaceId, gateway: schema.paymentSessions.gateway, createdAt: schema.paymentSessions.createdAt })
      .from(schema.paymentSessions).where(and(eq(schema.paymentSessions.status, "pending"), lt(schema.paymentSessions.createdAt, staleAt)))
      .orderBy(desc(schema.paymentSessions.createdAt)).limit(50),
    db.select({ c: count() }).from(schema.qrFlags).where(eq(schema.qrFlags.status, "pending")),
    db.selectDistinct({ id: schema.workspaces.ownerId, email: schema.users.email })
      .from(schema.workspaces).innerJoin(schema.users, eq(schema.users.id, schema.workspaces.ownerId))
      .where(eq(schema.users.status, "active")),
  ]);
  const quota: { email: string; tier: Awaited<ReturnType<typeof accountTier>>; usage: Awaited<ReturnType<typeof accountUsage>>; limits: ReturnType<typeof getLimits> }[] = [];
  const period = periodOf();
  // ponytail: O(owners) quota checks; aggregate in SQL when owner count makes this slow.
  for (let i = 0; i < owners.length; i += 50) {
    const batch = await Promise.all(owners.slice(i, i + 50).map(async (owner) => {
      const tier = await accountTier(db, owner.id);
      const limits = getLimits(tier);
      const usage = await accountUsage(db, owner.id, period);
      const nearQr = limits.qrLimit > 0 && usage.qrTotal / limits.qrLimit >= 0.8;
      const nearScans = limits.scanQuotaMonthly > 0 && usage.scans / limits.scanQuotaMonthly >= 0.8;
      return nearQr || nearScans ? { email: owner.email, tier, usage, limits } : null;
    }));
    quota.push(...batch.filter((row): row is NonNullable<typeof row> => row !== null));
  }
  return { expiring, overdue, pending, pendingFlags: flagCount?.c ?? 0, quota };
}

export async function getTopWorkspacesByScans(db: Db) {
  return db
    .select({
      workspaceId: schema.qrCodes.workspaceId,
      workspaceName: schema.workspaces.name,
      scanCount: count(schema.qrScanEvents.id),
    })
    .from(schema.qrScanEvents)
    .innerJoin(schema.qrCodes, eq(schema.qrScanEvents.qrId, schema.qrCodes.id))
    .innerJoin(schema.workspaces, eq(schema.qrCodes.workspaceId, schema.workspaces.id))
    .groupBy(schema.qrCodes.workspaceId, schema.workspaces.name)
    .orderBy(desc(count(schema.qrScanEvents.id)))
    .limit(5);
}

// ── Users ─────────────────────────────────────────────────────
export async function getAdminUserDetails(db: Db, id: string) {
  const [user] = await db.select({
    id: schema.users.id, email: schema.users.email, name: schema.users.name,
    phone: schema.users.phone, company: schema.users.company, country: schema.users.country,
    status: schema.users.status, isAdmin: schema.users.isAdmin,
    twoFactorEnabled: schema.users.twoFactorEnabled, emailVerifiedAt: schema.users.emailVerifiedAt,
    createdAt: schema.users.createdAt,
  }).from(schema.users).where(eq(schema.users.id, id)).limit(1);
  if (!user) return null;
  const workspaces = await db.select({
    id: schema.workspaces.id, name: schema.workspaces.name,
    planTier: schema.subscriptions.planTier, planStatus: schema.subscriptions.status,
    periodEnd: schema.subscriptions.currentPeriodEnd,
  }).from(schema.workspaces)
    .leftJoin(schema.subscriptions, eq(schema.subscriptions.workspaceId, schema.workspaces.id))
    .where(eq(schema.workspaces.ownerId, id));
  const memberships = await db.select({ id: schema.workspaces.id, name: schema.workspaces.name, role: schema.workspaceMembers.role })
    .from(schema.workspaceMembers)
    .innerJoin(schema.workspaces, eq(schema.workspaces.id, schema.workspaceMembers.workspaceId))
    .where(eq(schema.workspaceMembers.userId, id));
  return { user, effectiveTier: await accountTier(db, id), workspaces, memberships };
}

export interface AdminUserListParams {
  page: number; pageSize: number; search: string; status: string;
}

export async function listAdminUsers(db: Db, p: AdminUserListParams) {
  const offset = (p.page - 1) * p.pageSize;
  const where = and(
    p.search
      ? or(ilike(schema.users.email, `%${p.search}%`), ilike(schema.users.name, `%${p.search}%`))
      : undefined,
    p.status ? sql`${schema.users.status} = ${p.status}` : undefined,
  );

  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: schema.users.id,
        email: schema.users.email,
        name: schema.users.name,
        status: schema.users.status,
        isAdmin: schema.users.isAdmin,
        twoFactorEnabled: schema.users.twoFactorEnabled,
        emailVerifiedAt: schema.users.emailVerifiedAt,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users)
      .where(where)
      .orderBy(desc(schema.users.createdAt))
      .limit(p.pageSize)
      .offset(offset),
    db.select({ c: count() }).from(schema.users).where(where),
  ]);

  return { rows, total: total!.c };
}

// ── Workspaces ────────────────────────────────────────────────
export interface AdminWorkspaceListParams {
  page: number; pageSize: number; search: string;
}

export async function listAdminWorkspaces(db: Db, p: AdminWorkspaceListParams) {
  const offset = (p.page - 1) * p.pageSize;
  const where = p.search ? ilike(schema.workspaces.name, `%${p.search}%`) : undefined;

  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: schema.workspaces.id,
        name: schema.workspaces.name,
        ownerId: schema.workspaces.ownerId,
        ownerEmail: schema.users.email,
        createdAt: schema.workspaces.createdAt,
        memberCount: count(schema.workspaceMembers.id),
        planTier: schema.subscriptions.planTier,
      })
      .from(schema.workspaces)
      .innerJoin(schema.users, eq(schema.workspaces.ownerId, schema.users.id))
      .leftJoin(schema.workspaceMembers, eq(schema.workspaceMembers.workspaceId, schema.workspaces.id))
      .leftJoin(schema.subscriptions, eq(schema.subscriptions.workspaceId, schema.workspaces.id))
      .where(where)
      .groupBy(schema.workspaces.id, schema.users.email, schema.subscriptions.planTier)
      .orderBy(desc(schema.workspaces.createdAt))
      .limit(p.pageSize)
      .offset(offset),
    db.select({ c: count() }).from(schema.workspaces).where(where),
  ]);

  const owners = [...new Set(rows.map((row) => row.ownerId))];
  const ownerPlans = new Map(await Promise.all(owners.map(async (ownerId) => {
    const [tier, usage] = await Promise.all([accountTier(db, ownerId), accountUsage(db, ownerId, periodOf())]);
    return [ownerId, { tier, usage, limits: getLimits(tier) }] as const;
  })));
  return { rows: rows.map((row) => ({ ...row, ownerPlan: ownerPlans.get(row.ownerId)! })), total: total!.c };
}

// ── Billing ───────────────────────────────────────────────────
export interface AdminBillingListParams {
  page: number; pageSize: number; tier: string; status: string;
}

export async function listAdminSubscriptions(db: Db, p: AdminBillingListParams) {
  const offset = (p.page - 1) * p.pageSize;
  const where = and(
    p.tier ? sql`${schema.subscriptions.planTier} = ${p.tier}` : undefined,
    p.status ? sql`${schema.subscriptions.status} = ${p.status}` : undefined,
  );

  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: schema.subscriptions.id,
        workspaceId: schema.subscriptions.workspaceId,
        workspaceName: schema.workspaces.name,
        planTier: schema.subscriptions.planTier,
        billingCycle: schema.subscriptions.billingCycle,
        currency: schema.subscriptions.currency,
        paymentProvider: schema.subscriptions.paymentProvider,
        status: schema.subscriptions.status,
        currentPeriodEnd: schema.subscriptions.currentPeriodEnd,
        cancelAtPeriodEnd: schema.subscriptions.cancelAtPeriodEnd,
        pendingTier: schema.subscriptions.pendingTier,
        pendingCycle: schema.subscriptions.pendingCycle,
        createdAt: schema.subscriptions.createdAt,
      })
      .from(schema.subscriptions)
      .innerJoin(schema.workspaces, eq(schema.subscriptions.workspaceId, schema.workspaces.id))
      .where(where)
      .orderBy(desc(schema.subscriptions.createdAt))
      .limit(p.pageSize)
      .offset(offset),
    db.select({ c: count() }).from(schema.subscriptions).where(where),
  ]);

  return { rows, total: total!.c };
}
