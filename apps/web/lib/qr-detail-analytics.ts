import type { ReportPeriod } from "@/lib/report-export";

export type ChartGranularity = "day" | "week" | "month";
export interface ScanPoint { date: string; value: number }

export function accountTimeZone(value?: string | null): string {
  if (!value) return "Asia/Ho_Chi_Minh";
  try { new Intl.DateTimeFormat("en", { timeZone: value }).format(); return value; }
  catch { return "Asia/Ho_Chi_Minh"; }
}

export function dateInTimeZone(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function shiftDate(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function timeZoneOffset(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const n = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)!.value);
  return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second")) - instant.getTime();
}

export function zonedMidnight(date: string, timeZone: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new RangeError("Invalid date");
  const target = Date.parse(`${date}T00:00:00.000Z`);
  if (!Number.isFinite(target) || new Date(target).toISOString().slice(0, 10) !== date) throw new RangeError("Invalid date");
  let instant = new Date(target);
  for (let i = 0; i < 3; i++) instant = new Date(target - timeZoneOffset(instant, timeZone));
  return instant;
}

export function analyticsRange(
  period: ReportPeriod,
  now: Date,
  timeZone: string,
  customFrom?: string,
  customTo?: string,
): { from?: Date; to?: Date } {
  if (period === "all") return {};
  const today = dateInTimeZone(now, timeZone);
  if (period === "custom") {
    if (!customFrom || !customTo || customFrom > customTo) throw new RangeError("Invalid custom date range");
    return { from: zonedMidnight(customFrom, timeZone), to: zonedMidnight(shiftDate(customTo, 1), timeZone) };
  }
  if (period === "1") return { from: zonedMidnight(shiftDate(today, -1), timeZone), to: zonedMidnight(today, timeZone) };
  return {
    from: zonedMidnight(shiftDate(today, -(Number(period) - 1)), timeZone),
    to: zonedMidnight(shiftDate(today, 1), timeZone),
  };
}

function bucketKey(date: string, granularity: ChartGranularity): string {
  if (granularity === "day") return date;
  if (granularity === "month") return `${date.slice(0, 7)}-01`;
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() - ((value.getUTCDay() + 6) % 7));
  return value.toISOString().slice(0, 10);
}

export function aggregateSeries(points: ScanPoint[], granularity: ChartGranularity): ScanPoint[] {
  const totals = new Map<string, number>();
  for (const point of points) {
    const key = bucketKey(point.date, granularity);
    totals.set(key, (totals.get(key) ?? 0) + point.value);
  }
  return [...totals].map(([date, value]) => ({ date, value }));
}
