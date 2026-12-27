import { and, count, countDistinct, eq, gte, lt, ne, sql, desc, inArray } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { listQr, toPublicQr, type PublicQr } from "@qr/qr-core";

export interface AnalyticsData {
  qrs: Pick<PublicQr, "id" | "name" | "slug" | "type">[];
  stats: {
    totalScans: number;
    uniqueScans: number;
    last30: number;
    prev30: number;
    today: number;
    avgPerDay: number;
  };
  daily: { label: string; total: number; unique: number }[];
  weekly: { label: string; total: number; unique: number }[];
  monthly: { label: string; total: number; unique: number }[];
  byDevice: { name: string; value: number }[];
  byOs: { name: string; value: number }[];
  byCountry: { name: string; value: number }[];
  byCity: { name: string; value: number }[];
  byHour: { hour: number; value: number }[];
  recent: {
    id: string;
    scannedAt: Date;
    country: string | null;
    device: string | null;
    browser: string | null;
  }[];
}

const DAY_MS = 86400_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function startOfDay(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Thứ Hai của tuần chứa `d` — khớp `date_trunc('week')` của Postgres (ISO week, bắt đầu thứ Hai). */
function startOfWeek(d: Date) {
  const s = startOfDay(d);
  return new Date(s.getTime() - ((s.getUTCDay() + 6) % 7) * DAY_MS);
}

export async function getWorkspaceAnalytics(
  workspaceId: string,
  qrFilter?: string[],
  now = new Date(),
): Promise<AnalyticsData> {
  const db = getDb();

  // load QRs for workspace (up to 100 for chip row)
  const { items } = await listQr(db, workspaceId, { pageSize: 100 });
  const qrs = items.map(toPublicQr).map((q) => ({
    id: q.id, name: q.name, slug: q.slug, type: q.type,
  }));

  const hasFilter = Boolean(qrFilter?.length);
  const requestedIds = [...new Set((qrFilter ?? [])
    .filter((id) => typeof id === "string" && UUID.test(id)).map((id) => id.toLowerCase()))];

  if ((!hasFilter && qrs.length === 0) || (hasFilter && requestedIds.length === 0)) {
    return {
      qrs, stats: { totalScans: 0, uniqueScans: 0, last30: 0, prev30: 0, today: 0, avgPerDay: 0 },
      daily: [], weekly: [], monthly: [],
      byDevice: [], byOs: [], byCountry: [], byCity: [], byHour: [],
      recent: [],
    };
  }

  // Chip pagination is presentation only. Each scan query independently enforces
  // workspace ownership, and a supplied filter can only narrow that selection.
  const qrIds = db.select({ id: schema.qrCodes.id }).from(schema.qrCodes).where(and(
    eq(schema.qrCodes.workspaceId, workspaceId),
    hasFilter ? inArray(schema.qrCodes.id, requestedIds) : ne(schema.qrCodes.status, "archived"),
  ));

  const today = startOfDay(now);
  // "30 ngày qua" = đúng 30 bucket ngày KẾT THÚC hôm nay, để tổng cột chart == stats.last30.
  const d30 = new Date(today.getTime() - 29 * DAY_MS);
  const d60 = new Date(d30.getTime() - 30 * DAY_MS);

  function base(from?: Date, to?: Date) {
    const conds = [
      inArray(schema.qrScanEvents.qrId, qrIds),
      eq(schema.qrScanEvents.isBot, false),
    ];
    if (from) conds.push(gte(schema.qrScanEvents.scannedAt, from));
    if (to) conds.push(lt(schema.qrScanEvents.scannedAt, to));
    return and(...conds);
  }

  // 12-week weekly — mốc phải là thứ Hai để khớp key `date_trunc('week')` của Postgres.
  const w12 = new Date(startOfWeek(today).getTime() - 11 * 7 * DAY_MS);
  // 12-month monthly — cửa sổ phải phủ đủ 12 tháng render (trước đây query 90 ngày → 8 tháng luôn 0).
  const m12 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));

  // Run independent breakdowns in parallel.
  const [
    [totalRow],
    [uniqueRow],
    [last30Row],
    [prev30Row],
    [todayRow],
    dailyRows,
    weeklyRows,
    monthlyRows,
    deviceRows,
    osRows,
    countryRows,
    cityRows,
    hourRows,
    recentRows,
  ] = await Promise.all([
    db.select({ c: count() }).from(schema.qrScanEvents).where(base()),
    db.select({ c: countDistinct(schema.qrScanEvents.visitorHash) }).from(schema.qrScanEvents).where(base()),
    db.select({ c: count() }).from(schema.qrScanEvents).where(base(d30)),
    db.select({ c: count() }).from(schema.qrScanEvents).where(base(d60, d30)),
    db.select({ c: count() }).from(schema.qrScanEvents).where(base(today)),

    // 30-day daily
    db
      .select({
        day: sql<string>`to_char(date_trunc('day', ${schema.qrScanEvents.scannedAt}), 'YYYY-MM-DD')`,
        total: count(),
        unique: countDistinct(schema.qrScanEvents.visitorHash),
      })
      .from(schema.qrScanEvents)
      .where(base(d30))
      .groupBy(sql`date_trunc('day', ${schema.qrScanEvents.scannedAt})`),

    db
      .select({
        week: sql<string>`to_char(date_trunc('week', ${schema.qrScanEvents.scannedAt}), 'YYYY-MM-DD')`,
        total: count(),
        unique: countDistinct(schema.qrScanEvents.visitorHash),
      })
      .from(schema.qrScanEvents)
      .where(base(w12))
      .groupBy(sql`date_trunc('week', ${schema.qrScanEvents.scannedAt})`),

    db
      .select({
        mon: sql<string>`to_char(date_trunc('month', ${schema.qrScanEvents.scannedAt}), 'YYYY-MM')`,
        total: count(),
        unique: countDistinct(schema.qrScanEvents.visitorHash),
      })
      .from(schema.qrScanEvents)
      .where(base(m12))
      .groupBy(sql`date_trunc('month', ${schema.qrScanEvents.scannedAt})`),

    // device breakdown
    db
      .select({ name: schema.qrScanEvents.device, c: count() })
      .from(schema.qrScanEvents)
      .where(base(d30))
      .groupBy(schema.qrScanEvents.device)
      .orderBy(desc(count()))
      .limit(6),

    // os breakdown
    db
      .select({ name: schema.qrScanEvents.os, c: count() })
      .from(schema.qrScanEvents)
      .where(base(d30))
      .groupBy(schema.qrScanEvents.os)
      .orderBy(desc(count()))
      .limit(8),

    // country breakdown
    db
      .select({ name: schema.qrScanEvents.country, c: count() })
      .from(schema.qrScanEvents)
      .where(base(d30))
      .groupBy(schema.qrScanEvents.country)
      .orderBy(desc(count()))
      .limit(10),

    db
      .select({ name: schema.qrScanEvents.city, c: count() })
      .from(schema.qrScanEvents)
      .where(and(base(d30), ne(schema.qrScanEvents.city, "")))
      .groupBy(schema.qrScanEvents.city)
      .orderBy(desc(count()))
      .limit(10),

    // by-hour (0–23)
    db
      .select({
        hour: sql<number>`extract(hour from ${schema.qrScanEvents.scannedAt})::int`,
        c: count(),
      })
      .from(schema.qrScanEvents)
      .where(base(d30))
      .groupBy(sql`extract(hour from ${schema.qrScanEvents.scannedAt})`),

    // recent 20
    db
      .select({
        id: schema.qrScanEvents.id,
        scannedAt: schema.qrScanEvents.scannedAt,
        country: schema.qrScanEvents.country,
        device: schema.qrScanEvents.device,
        browser: schema.qrScanEvents.browser,
      })
      .from(schema.qrScanEvents)
      .where(base())
      .orderBy(desc(schema.qrScanEvents.scannedAt))
      .limit(20),
  ]);

  const dailyMap = new Map(dailyRows.map((r) => [r.day, r]));
  const daily: { label: string; total: number; unique: number }[] = [];
  for (let i = 0; i < 30; i++) {
    const d = new Date(d30.getTime() + i * DAY_MS);
    const row = dailyMap.get(d.toISOString().slice(0, 10));
    daily.push({
      label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}`,
      total: row?.total ?? 0,
      unique: row?.unique ?? 0,
    });
  }

  const weeklyMap = new Map(weeklyRows.map((r) => [r.week, r]));
  const weekly: { label: string; total: number; unique: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const from = new Date(w12.getTime() + i * 7 * DAY_MS);
    const to = new Date(from.getTime() + 6 * DAY_MS);
    const row = weeklyMap.get(from.toISOString().slice(0, 10));
    weekly.push({
      label: `${from.getUTCDate()}/${from.getUTCMonth() + 1}–${to.getUTCDate()}/${to.getUTCMonth() + 1}`,
      total: row?.total ?? 0,
      unique: row?.unique ?? 0,
    });
  }

  const monthlyMap = new Map(monthlyRows.map((r) => [r.mon, r]));
  const monthly: { label: string; total: number; unique: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(m12.getUTCFullYear(), m12.getUTCMonth() + i, 1));
    const mon = d.getUTCMonth() + 1;
    const row = monthlyMap.get(`${d.getUTCFullYear()}-${String(mon).padStart(2, "0")}`);
    monthly.push({ label: `T${mon}/${d.getUTCFullYear()}`, total: row?.total ?? 0, unique: row?.unique ?? 0 });
  }

  const byDevice = deviceRows.map((r) => ({ name: r.name ?? "Unknown", value: r.c }));
  const byOs = osRows.map((r) => ({ name: r.name ?? "Unknown", value: r.c }));
  const byCountry = countryRows.map((r) => ({ name: r.name ?? "Unknown", value: r.c }));
  const byCity = cityRows.map(r => ({ name: r.name!, value: r.c }));

  const hourMap = new Map(hourRows.map((r) => [r.hour, r.c]));
  const byHour = Array.from({ length: 24 }, (_, h) => ({ hour: h, value: hourMap.get(h) ?? 0 }));

  return {
    qrs,
    stats: {
      totalScans: totalRow?.c ?? 0,
      uniqueScans: uniqueRow?.c ?? 0,
      last30: last30Row?.c ?? 0,
      prev30: prev30Row?.c ?? 0,
      today: todayRow?.c ?? 0,
      avgPerDay: Math.round((last30Row?.c ?? 0) / 30),
    },
    daily,
    weekly,
    monthly,
    byDevice,
    byOs,
    byCountry,
    byCity,
    byHour,
    recent: recentRows,
  };
}
