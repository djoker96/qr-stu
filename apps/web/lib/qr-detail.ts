import { and, count, desc, eq, gte, lt, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { getDb, schema } from "@qr/db";
import { encodeContent, getQr, toPublicQr, type PublicQr } from "@qr/qr-core";
import type { ReportPeriod } from "@/lib/report-export";
import { analyticsRange, dateInTimeZone } from "@/lib/qr-detail-analytics";

export interface BreakdownRow {
  name: string;
  value: number;
  country?: string;
}

export interface QrDetailData {
  qr: PublicQr;
  qrData: string;
  currentDestination: string | null;
  period: ReportPeriod;
  timeZone: string;
  stats: {
    totalScans: number;
    uniqueScans: number;
    today: number;
  };
  series: { date: string; value: number }[];
  groups: {
    country: BreakdownRow[];
    region: BreakdownRow[];
    city: BreakdownRow[];
    device: BreakdownRow[];
    browser: BreakdownRow[];
    os: BreakdownRow[];
    language: BreakdownRow[];
    utmSource: BreakdownRow[];
    utmMedium: BreakdownRow[];
    utmCampaign: BreakdownRow[];
    utmTerm: BreakdownRow[];
    utmContent: BreakdownRow[];
  };
  heatmap: { day: number; hour: number; value: number }[];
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

interface QrDetailOptions {
  period?: ReportPeriod;
  from?: string;
  to?: string;
  timeZone?: string;
  now?: Date;
  advancedAnalytics?: boolean;
}

export async function getQrDetail(
  workspaceId: string,
  qrId: string,
  options: QrDetailOptions | Date = {},
): Promise<QrDetailData> {
  const opts: QrDetailOptions = options instanceof Date ? { now: options } : options;
  const now = opts.now ?? new Date();
  const period = opts.period ?? "30";
  const timeZone = opts.timeZone ?? "Asia/Ho_Chi_Minh";
  const range = analyticsRange(period, now, timeZone, opts.from, opts.to);
  const db = getDb();
  const qr = toPublicQr(await getQr(db, workspaceId, qrId));

  const scanCond = (from = range.from, to = range.to) => {
    const conds = [eq(schema.qrScanEvents.qrId, qrId), eq(schema.qrScanEvents.isBot, false)];
    if (from) conds.push(gte(schema.qrScanEvents.scannedAt, from));
    if (to) conds.push(lt(schema.qrScanEvents.scannedAt, to));
    return and(...conds);
  };
  const localDay = sql`(${schema.qrScanEvents.scannedAt} AT TIME ZONE ${timeZone})::date`;
  const localHour = sql`extract(hour from ${schema.qrScanEvents.scannedAt} AT TIME ZONE ${timeZone})`;
  const localDow = sql`extract(isodow from ${schema.qrScanEvents.scannedAt} AT TIME ZONE ${timeZone})`;

  const group = async (column: AnyPgColumn): Promise<BreakdownRow[]> => {
    const rows = await db.select({ name: column, value: count() })
      .from(schema.qrScanEvents).where(scanCond()).groupBy(column).orderBy(desc(count()));
    return rows.map((row) => ({ name: typeof row.name === "string" ? row.name : "Không xác định", value: row.value }));
  };
  const geoGroup = async (column: AnyPgColumn): Promise<BreakdownRow[]> => {
    const rows = await db.select({ name: column, country: schema.qrScanEvents.country, value: count() })
      .from(schema.qrScanEvents).where(scanCond()).groupBy(column, schema.qrScanEvents.country).orderBy(desc(count()));
    return rows.map((row) => ({ name: typeof row.name === "string" ? row.name : "Không xác định", country: row.country ?? "Không xác định", value: row.value }));
  };

  const yesterday = analyticsRange("1", now, timeZone);
  const throughToday = analyticsRange("7", now, timeZone);
  const [
    [totalRow], [uniqueRow], [todayRow], [destRow], dailyRows,
    country, region, city, device, browser, os, language,
    utmSource, utmMedium, utmCampaign, utmTerm, utmContent,
    heatRows, recentScans,
  ] = await Promise.all([
    db.select({ value: count() }).from(schema.qrScanEvents).where(scanCond()),
    db.select({ value: sql<number>`count(distinct (${schema.qrScanEvents.visitorHash}, ${localDay}))::int` })
      .from(schema.qrScanEvents).where(scanCond()),
    db.select({ value: count() }).from(schema.qrScanEvents).where(scanCond(yesterday.to, throughToday.to)),
    db.select({ url: schema.qrDestinations.url }).from(schema.qrDestinations)
      .where(and(eq(schema.qrDestinations.qrId, qrId), eq(schema.qrDestinations.isCurrent, true))).limit(1),
    db.select({ day: sql<string>`to_char(${localDay}, 'YYYY-MM-DD')`, value: count() })
      .from(schema.qrScanEvents).where(scanCond()).groupBy(sql`1`).orderBy(sql`1`),
    group(schema.qrScanEvents.country),
    geoGroup(schema.qrScanEvents.region),
    geoGroup(schema.qrScanEvents.city),
    group(schema.qrScanEvents.device),
    group(schema.qrScanEvents.browser),
    group(schema.qrScanEvents.os),
    group(schema.qrScanEvents.language),
    group(schema.qrScanEvents.utmSource),
    group(schema.qrScanEvents.utmMedium),
    group(schema.qrScanEvents.utmCampaign),
    group(schema.qrScanEvents.utmTerm),
    group(schema.qrScanEvents.utmContent),
    db.select({ day: sql<number>`${localDow}::int - 1`, hour: sql<number>`${localHour}::int`, value: count() })
      .from(schema.qrScanEvents).where(scanCond()).groupBy(sql`1`, sql`2`),
    db.select({
      id: schema.qrScanEvents.id, scannedAt: schema.qrScanEvents.scannedAt,
      country: schema.qrScanEvents.country, device: schema.qrScanEvents.device,
      os: schema.qrScanEvents.os, browser: schema.qrScanEvents.browser, isBot: schema.qrScanEvents.isBot,
    }).from(schema.qrScanEvents).where(scanCond()).orderBy(desc(schema.qrScanEvents.scannedAt)).limit(20),
  ]);

  const redirectBaseUrl = (process.env.REDIRECT_BASE_URL ?? "http://localhost:8787").replace(/\/$/, "");
  let qrData = "";
  if (qr.type === "dynamic" && qr.slug) qrData = `${redirectBaseUrl}/${qr.slug}`;
  else {
    try { qrData = encodeContent(qr.contentType ?? qr.type, qr.content); }
    catch {
      const legacyContent = qr.content as Record<string, unknown>;
      qrData = String(legacyContent.url ?? legacyContent.text ?? qr.name);
    }
  }

  const dayMap = new Map(dailyRows.map((row) => [row.day, row.value]));
  const firstDay = range.from ? dateInTimeZone(range.from, timeZone) : dailyRows[0]?.day;
  const lastDay = range.to
    ? dateInTimeZone(new Date(range.to.getTime() - 1), timeZone)
    : dateInTimeZone(now, timeZone);
  const series: { date: string; value: number }[] = [];
  if (firstDay && lastDay) {
    for (let cursor = new Date(`${firstDay}T00:00:00Z`); cursor <= new Date(`${lastDay}T00:00:00Z`); cursor.setUTCDate(cursor.getUTCDate() + 1)) {
      const date = cursor.toISOString().slice(0, 10);
      series.push({ date, value: dayMap.get(date) ?? 0 });
    }
  }

  const total = totalRow?.value ?? 0;
  const safeGeo = opts.advancedAnalytics === false ? [] : undefined;

  return {
    qr, qrData, currentDestination: destRow?.url ?? null, period, timeZone,
    stats: { totalScans: total, uniqueScans: uniqueRow?.value ?? 0, today: todayRow?.value ?? 0 },
    series,
    groups: {
      country: safeGeo ?? country, region: safeGeo ?? region, city: safeGeo ?? city,
      device, browser, os, language, utmSource, utmMedium, utmCampaign, utmTerm, utmContent,
    },
    heatmap: opts.advancedAnalytics === false ? [] : heatRows,
    recentScans,
  };
}
