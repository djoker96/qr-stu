import { desc, sql, count, eq, ilike, or, and, gte } from "drizzle-orm";
import { getDb, schema } from "@qr/db";

type Db = ReturnType<typeof getDb>;

// ── System Stats ──────────────────────────────────────────────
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

  return { rows, total: total!.c };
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
        status: schema.subscriptions.status,
        currentPeriodEnd: schema.subscriptions.currentPeriodEnd,
        cancelAtPeriodEnd: schema.subscriptions.cancelAtPeriodEnd,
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
