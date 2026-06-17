import { and, count, countDistinct, eq, gte, lt, desc, sql } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getQr, toPublicQr, type PublicQr } from "@qr/qr-core";

export interface QrDetailData {
  qr: PublicQr;
  currentDestination: string | null;
  stats: {
    totalScans: number;
    uniqueScans: number;
    today: number;
    last7: number;
    prev7: number;
  };
  daily14: { label: string; value: number }[];
  daily30: { label: string; value: number }[];
  breakdown: {
    mobilePct: number;
    topCountry: { name: string; pct: number } | null;
    iosPct: number;
  };
  recentScans: {
    id: string;
    scannedAt: Date;
    country: string | null;
    device: string | null;
    os: string | null;
    browser: string | null;
    isBot: boolean;
  }[];
}

function startOfDay(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export async function getQrDetail(
  workspaceId: string,
  qrId: string,
  now = new Date(),
): Promise<QrDetailData> {
  const db = getDb();
  const qr = toPublicQr(await getQr(db, workspaceId, qrId));

  const today = startOfDay(now);
  const d7 = new Date(today.getTime() - 7 * 86400_000);
  const d14 = new Date(today.getTime() - 13 * 86400_000);
  const d14Ago = new Date(today.getTime() - 14 * 86400_000);
  const d30 = new Date(today.getTime() - 29 * 86400_000);

  const scanCond = (from?: Date, to?: Date) => {
    const conds = [
      eq(schema.qrScanEvents.qrId, qrId),
      eq(schema.qrScanEvents.isBot, false),
    ];
    if (from) conds.push(gte(schema.qrScanEvents.scannedAt, from));
    if (to) conds.push(lt(schema.qrScanEvents.scannedAt, to));
    return and(...conds);
  };

  const [totalRow] = await db
    .select({ c: count() })
    .from(schema.qrScanEvents)
    .where(scanCond());

  const [uniqueRow] = await db
    .select({ c: countDistinct(schema.qrScanEvents.visitorHash) })
    .from(schema.qrScanEvents)
    .where(scanCond());

  const [todayRow] = await db
    .select({ c: count() })
    .from(schema.qrScanEvents)
    .where(scanCond(today));

  const [last7Row] = await db
    .select({ c: count() })
    .from(schema.qrScanEvents)
    .where(scanCond(d7));

  const [prev7Row] = await db
    .select({ c: count() })
    .from(schema.qrScanEvents)
    .where(scanCond(d14Ago, d7));

  // destination hiện tại (dynamic QR)
  const [destRow] = await db
    .select({ url: schema.qrDestinations.url })
    .from(schema.qrDestinations)
    .where(
      and(
        eq(schema.qrDestinations.qrId, qrId),
        eq(schema.qrDestinations.isCurrent, true),
      ),
    )
    .limit(1);

  // 14-day daily chart
  const rows = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${schema.qrScanEvents.scannedAt}), 'YYYY-MM-DD')`,
      c: count(),
    })
    .from(schema.qrScanEvents)
    .where(
      and(
        eq(schema.qrScanEvents.qrId, qrId),
        eq(schema.qrScanEvents.isBot, false),
        gte(schema.qrScanEvents.scannedAt, d14),
      ),
    )
    .groupBy(sql`date_trunc('day', ${schema.qrScanEvents.scannedAt})`);

  const byDay = new Map(rows.map((r) => [r.day, r.c]));
  const daily14: { label: string; value: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(d14.getTime() + i * 86400_000);
    const key = d.toISOString().slice(0, 10);
    daily14.push({
      label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}`,
      value: byDay.get(key) ?? 0,
    });
  }

  // 30-day daily chart
  const rows30 = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${schema.qrScanEvents.scannedAt}), 'YYYY-MM-DD')`,
      c: count(),
    })
    .from(schema.qrScanEvents)
    .where(
      and(
        eq(schema.qrScanEvents.qrId, qrId),
        eq(schema.qrScanEvents.isBot, false),
        gte(schema.qrScanEvents.scannedAt, d30),
      ),
    )
    .groupBy(sql`date_trunc('day', ${schema.qrScanEvents.scannedAt})`);
  const byDay30 = new Map(rows30.map((r) => [r.day, r.c]));
  const daily30: { label: string; value: number }[] = [];
  for (let i = 0; i < 30; i++) {
    const d = new Date(d30.getTime() + i * 86400_000);
    const key = d.toISOString().slice(0, 10);
    daily30.push({ label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}`, value: byDay30.get(key) ?? 0 });
  }

  // breakdown: device mobile %, top country %, iOS % (non-bot, all-time)
  const total = totalRow?.c ?? 0;
  const pctOf = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
  const [mobileRow] = await db
    .select({ c: count() })
    .from(schema.qrScanEvents)
    .where(and(scanCond(), sql`lower(${schema.qrScanEvents.device}) like '%mobile%'`));
  const [iosRow] = await db
    .select({ c: count() })
    .from(schema.qrScanEvents)
    .where(and(scanCond(), sql`lower(${schema.qrScanEvents.os}) like '%ios%'`));
  const [topCountryRow] = await db
    .select({ name: schema.qrScanEvents.country, c: count() })
    .from(schema.qrScanEvents)
    .where(and(scanCond(), sql`${schema.qrScanEvents.country} is not null`))
    .groupBy(schema.qrScanEvents.country)
    .orderBy(desc(count()))
    .limit(1);

  // recent scans (20 dòng)
  const recentScans = await db
    .select({
      id: schema.qrScanEvents.id,
      scannedAt: schema.qrScanEvents.scannedAt,
      country: schema.qrScanEvents.country,
      device: schema.qrScanEvents.device,
      os: schema.qrScanEvents.os,
      browser: schema.qrScanEvents.browser,
      isBot: schema.qrScanEvents.isBot,
    })
    .from(schema.qrScanEvents)
    .where(eq(schema.qrScanEvents.qrId, qrId))
    .orderBy(desc(schema.qrScanEvents.scannedAt))
    .limit(20);

  return {
    qr,
    currentDestination: destRow?.url ?? null,
    stats: {
      totalScans: total,
      uniqueScans: uniqueRow?.c ?? 0,
      today: todayRow?.c ?? 0,
      last7: last7Row?.c ?? 0,
      prev7: prev7Row?.c ?? 0,
    },
    daily14,
    daily30,
    breakdown: {
      mobilePct: pctOf(mobileRow?.c ?? 0),
      iosPct: pctOf(iosRow?.c ?? 0),
      topCountry: topCountryRow?.name
        ? { name: topCountryRow.name, pct: pctOf(topCountryRow.c) }
        : null,
    },
    recentScans,
  };
}
