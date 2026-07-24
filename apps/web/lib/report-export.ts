import { and, desc, eq, gte, inArray, lt } from "drizzle-orm";
import * as XLSX from "xlsx";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";

export interface ExportRow {
  qrName: string;
  scannedAt: Date;
  country: string | null;
  device: string | null;
  os: string | null;
  browser: string | null;
  isBot: boolean;
}

export type ReportPeriod = "1" | "7" | "30" | "all" | "custom";

export function isReportPeriod(value: unknown): value is ReportPeriod {
  return value === "1" || value === "7" || value === "30" || value === "all" || value === "custom";
}

function parseDate(value: string | undefined): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? undefined : date;
}

export function periodToDates(
  period: ReportPeriod,
  now = new Date(),
  customFrom?: string,
  customTo?: string,
): { from?: Date; to?: Date } {
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  if (period === "all") return {};

  if (period === "custom") {
    const from = parseDate(customFrom);
    const end = parseDate(customTo);
    if (!from || !end || from > end) throw new RangeError("Invalid custom date range");
    return { from, to: new Date(end.getTime() + 86400_000) };
  }

  if (period === "1") {
    return {
      from: new Date(today.getTime() - 86400_000),
      to: today,
    };
  }

  const days = Number(period);
  return {
    from: new Date(today.getTime() - (days - 1) * 86400_000),
    to: new Date(today.getTime() + 86400_000),
  };
}

export async function getExportRows(
  db: Db,
  workspaceId: string,
  from?: Date,
  to?: Date,
  qrIds?: string[],
  limit = 10_000,
): Promise<ExportRow[]> {
  const conds = [eq(schema.qrCodes.workspaceId, workspaceId)];
  if (from) conds.push(gte(schema.qrScanEvents.scannedAt, from));
  if (to) conds.push(lt(schema.qrScanEvents.scannedAt, to));
  if (qrIds?.length) conds.push(inArray(schema.qrScanEvents.qrId, qrIds));

  const rows = await db
    .select({
      qrName: schema.qrCodes.name,
      scannedAt: schema.qrScanEvents.scannedAt,
      country: schema.qrScanEvents.country,
      device: schema.qrScanEvents.device,
      os: schema.qrScanEvents.os,
      browser: schema.qrScanEvents.browser,
      isBot: schema.qrScanEvents.isBot,
    })
    .from(schema.qrScanEvents)
    .innerJoin(schema.qrCodes, eq(schema.qrScanEvents.qrId, schema.qrCodes.id))
    .where(and(...conds))
    .orderBy(desc(schema.qrScanEvents.scannedAt))
    .limit(limit);

  return rows;
}

function escapeCell(val: string): string {
  if (val.includes(",") || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function rowsToXlsx(rows: ExportRow[]): Uint8Array {
  const data = [
    ["QR Name", "Scanned At", "Country", "Device", "OS", "Browser", "Is Bot"],
    ...rows.map((r) => [
      r.qrName,
      r.scannedAt.toISOString().slice(0, 19).replace("T", " "),
      r.country ?? "",
      r.device ?? "",
      r.os ?? "",
      r.browser ?? "",
      r.isBot,
    ]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Scans");
  return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
}

export function rowsToCsv(rows: ExportRow[]): string {
  const header = "QR Name,Scanned At,Country,Device,OS,Browser,Is Bot";
  const lines = rows.map((r) =>
    [
      escapeCell(r.qrName),
      r.scannedAt.toISOString().slice(0, 19).replace("T", " "),
      r.country ?? "",
      r.device ?? "",
      r.os ?? "",
      r.browser ?? "",
      String(r.isBot),
    ].join(","),
  );
  return [header, ...lines].join("\n");
}
