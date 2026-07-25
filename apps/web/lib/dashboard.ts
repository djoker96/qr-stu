import { and, eq, gte, lt, count, desc, sql } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import {
  accountQrCounts,
  accountScanCount,
  getLimits,
  ownerOfWorkspace,
  periodOf,
  type Tier,
} from "@qr/billing-core";
import { periodToDates, type ReportPeriod } from "@/lib/report-export";

const DAY_MS = 86400_000;

export interface DashboardFilter {
  period: ReportPeriod;
  from?: string;
  to?: string;
}

export interface DashboardData {
  totalQr: number;
  newThisMonth: number;
  activeQr: number;
  pausedQr: number;
  scansInRange: number;
  scansPreviousRange: number | null;
  scansToday: number;
  scansYesterday: number;
  /** 1 phần tử / ngày trong khoảng đang chọn; `date` = YYYY-MM-DD (UTC). */
  daily: { date: string; value: number }[];
  /** Hạn mức tính theo tài khoản (cộng mọi workspace cùng chủ sở hữu). */
  quota: {
    qrUsed: number;
    qrLimit: number;
    dynamicUsed: number;
    dynamicLimit: number;
    scansThisMonth: number;
    scanQuota: number;
  };
  topQr: { id: string; name: string; type: string; status: string; scans: number }[];
}

function startOfDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export async function getDashboardData(
  workspaceId: string,
  tier: Tier,
  filter: DashboardFilter = { period: "30" },
  now = new Date(),
): Promise<DashboardData> {
  const db = getDb();
  const limits = getLimits(tier);
  const today = startOfDay(now);
  const tomorrow = new Date(today.getTime() + DAY_MS);
  const yesterday = new Date(today.getTime() - DAY_MS);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const range = periodToDates(filter.period, now, filter.from, filter.to);
  const rangeDuration = range.from && range.to ? range.to.getTime() - range.from.getTime() : 0;
  const previousRange = rangeDuration > 0 && range.from
    ? { from: new Date(range.from.getTime() - rangeDuration), to: range.from }
    : null;

  // scan count join (loại bot)
  const scanCount = async (from?: Date, to?: Date) => {
    const conds = [eq(schema.qrCodes.workspaceId, workspaceId), eq(schema.qrScanEvents.isBot, false)];
    if (from) conds.push(gte(schema.qrScanEvents.scannedAt, from));
    if (to) conds.push(lt(schema.qrScanEvents.scannedAt, to));
    const [r] = await db
      .select({ c: count() })
      .from(schema.qrScanEvents)
      .innerJoin(schema.qrCodes, eq(schema.qrScanEvents.qrId, schema.qrCodes.id))
      .where(and(...conds));
    return r?.c ?? 0;
  };

  const qrCountWhere = async (...extra: (ReturnType<typeof eq>)[]) => {
    const [r] = await db
      .select({ c: count() })
      .from(schema.qrCodes)
      .where(and(eq(schema.qrCodes.workspaceId, workspaceId), ...extra));
    return r?.c ?? 0;
  };

  const [totalQr, newThisMonth, activeQr, pausedQr] = await Promise.all([
    qrCountWhere(),
    qrCountWhere(gte(schema.qrCodes.createdAt, monthStart)),
    qrCountWhere(eq(schema.qrCodes.status, "active")),
    qrCountWhere(eq(schema.qrCodes.status, "paused")),
  ]);

  const [scansInRange, scansPreviousRange, scansToday, scansYesterday] = await Promise.all([
    scanCount(range.from, range.to),
    previousRange ? scanCount(previousRange.from, previousRange.to) : Promise.resolve(null),
    scanCount(today, tomorrow),
    scanCount(yesterday, today),
  ]);

  // Quota theo TÀI KHOẢN, không theo workspace.
  const ownerId = await ownerOfWorkspace(db, workspaceId);
  const accountQr = ownerId ? await accountQrCounts(db, ownerId) : { total: 0, dynamic: 0 };
  const scansThisMonth = ownerId ? await accountScanCount(db, ownerId, periodOf(now)) : 0;

  const dailyConds = [
    eq(schema.qrCodes.workspaceId, workspaceId),
    eq(schema.qrScanEvents.isBot, false),
  ];
  if (range.from) dailyConds.push(gte(schema.qrScanEvents.scannedAt, range.from));
  if (range.to) dailyConds.push(lt(schema.qrScanEvents.scannedAt, range.to));

  const rows = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${schema.qrScanEvents.scannedAt}), 'YYYY-MM-DD')`,
      c: count(),
    })
    .from(schema.qrScanEvents)
    .innerJoin(schema.qrCodes, eq(schema.qrScanEvents.qrId, schema.qrCodes.id))
    .where(and(...dailyConds))
    .groupBy(sql`date_trunc('day', ${schema.qrScanEvents.scannedAt})`)
    .orderBy(sql`date_trunc('day', ${schema.qrScanEvents.scannedAt})`);
  const byDay = new Map(rows.map((r) => [r.day, r.c]));
  const daily: { date: string; value: number }[] = [];
  const firstRowDate = rows[0]?.day ? new Date(`${rows[0].day}T00:00:00.000Z`) : today;
  const seriesFrom = range.from ?? firstRowDate;
  const seriesTo = range.to ?? tomorrow;
  const dayCount = Math.max(1, Math.ceil((seriesTo.getTime() - seriesFrom.getTime()) / DAY_MS));
  for (let i = 0; i < dayCount; i++) {
    const d = new Date(seriesFrom.getTime() + i * DAY_MS);
    const key = d.toISOString().slice(0, 10);
    daily.push({ date: key, value: byDay.get(key) ?? 0 });
  }

  const topScanConds = [
    eq(schema.qrScanEvents.qrId, schema.qrCodes.id),
    eq(schema.qrScanEvents.isBot, false),
  ];
  if (range.from) topScanConds.push(gte(schema.qrScanEvents.scannedAt, range.from));
  if (range.to) topScanConds.push(lt(schema.qrScanEvents.scannedAt, range.to));

  const top = await db
    .select({
      id: schema.qrCodes.id,
      name: schema.qrCodes.name,
      type: schema.qrCodes.type,
      status: schema.qrCodes.status,
      scans: count(schema.qrScanEvents.id),
    })
    .from(schema.qrCodes)
    .leftJoin(schema.qrScanEvents, and(...topScanConds))
    .where(eq(schema.qrCodes.workspaceId, workspaceId))
    .groupBy(schema.qrCodes.id)
    .orderBy(desc(count(schema.qrScanEvents.id)))
    .limit(5);

  return {
    totalQr,
    newThisMonth,
    activeQr,
    pausedQr,
    scansInRange,
    scansPreviousRange,
    scansToday,
    scansYesterday,
    daily,
    quota: {
      qrUsed: accountQr.total,
      qrLimit: limits.qrLimit,
      dynamicUsed: accountQr.dynamic,
      dynamicLimit: limits.dynamicQrLimit,
      scansThisMonth,
      scanQuota: limits.scanQuotaMonthly,
    },
    topQr: top,
  };
}
