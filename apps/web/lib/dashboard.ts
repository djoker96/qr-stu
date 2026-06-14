import { and, eq, ne, gte, lt, count, desc, sql } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getLimits, type Tier } from "@qr/billing-core";

export interface DashboardData {
  totalQr: number;
  newThisMonth: number;
  activeQr: number;
  pausedQr: number;
  scans30: number;
  scansPrev30: number;
  scansToday: number;
  scansYesterday: number;
  daily: { label: string; value: number }[];
  quota: {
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

export async function getDashboardData(workspaceId: string, tier: Tier, now = new Date()): Promise<DashboardData> {
  const db = getDb();
  const limits = getLimits(tier);
  const today = startOfDay(now);
  const yesterday = new Date(today.getTime() - 86400_000);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const d30 = new Date(today.getTime() - 30 * 86400_000);
  const d60 = new Date(today.getTime() - 60 * 86400_000);
  const d14 = new Date(today.getTime() - 13 * 86400_000);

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

  const [totalQr, newThisMonth, activeQr, pausedQr, dynamicUsed] = await Promise.all([
    qrCountWhere(),
    qrCountWhere(gte(schema.qrCodes.createdAt, monthStart)),
    qrCountWhere(eq(schema.qrCodes.status, "active")),
    qrCountWhere(eq(schema.qrCodes.status, "paused")),
    qrCountWhere(eq(schema.qrCodes.type, "dynamic"), ne(schema.qrCodes.status, "archived")),
  ]);

  const [scans30, scansPrev30, scansToday, scansYesterday, scansThisMonth] = await Promise.all([
    scanCount(d30),
    scanCount(d60, d30),
    scanCount(today),
    scanCount(yesterday, today),
    scanCount(monthStart),
  ]);

  // daily 14 ngày
  const rows = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${schema.qrScanEvents.scannedAt}), 'YYYY-MM-DD')`,
      c: count(),
    })
    .from(schema.qrScanEvents)
    .innerJoin(schema.qrCodes, eq(schema.qrScanEvents.qrId, schema.qrCodes.id))
    .where(
      and(
        eq(schema.qrCodes.workspaceId, workspaceId),
        eq(schema.qrScanEvents.isBot, false),
        gte(schema.qrScanEvents.scannedAt, d14),
      ),
    )
    .groupBy(sql`date_trunc('day', ${schema.qrScanEvents.scannedAt})`);
  const byDay = new Map(rows.map((r) => [r.day, r.c]));
  const daily: { label: string; value: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(d14.getTime() + i * 86400_000);
    const key = d.toISOString().slice(0, 10);
    daily.push({ label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}`, value: byDay.get(key) ?? 0 });
  }

  // top QR theo lượt quét
  const top = await db
    .select({
      id: schema.qrCodes.id,
      name: schema.qrCodes.name,
      type: schema.qrCodes.type,
      status: schema.qrCodes.status,
      scans: count(schema.qrScanEvents.id),
    })
    .from(schema.qrCodes)
    .leftJoin(
      schema.qrScanEvents,
      and(eq(schema.qrScanEvents.qrId, schema.qrCodes.id), eq(schema.qrScanEvents.isBot, false)),
    )
    .where(eq(schema.qrCodes.workspaceId, workspaceId))
    .groupBy(schema.qrCodes.id)
    .orderBy(desc(count(schema.qrScanEvents.id)))
    .limit(5);

  return {
    totalQr,
    newThisMonth,
    activeQr,
    pausedQr,
    scans30,
    scansPrev30,
    scansToday,
    scansYesterday,
    daily,
    quota: {
      dynamicUsed,
      dynamicLimit: limits.dynamicQrLimit,
      scansThisMonth,
      scanQuota: limits.scanQuotaMonthly,
    },
    topQr: top,
  };
}
