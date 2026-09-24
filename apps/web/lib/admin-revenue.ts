import { and, count, desc, eq, gte, lt, sql } from "drizzle-orm";
import { getDb, schema } from "@qr/db";

type Db = ReturnType<typeof getDb>;
export type RevenueFilters = {
  from: string; to: string; group: "day" | "month";
  currency: "" | "VND" | "USD"; gateway: string; status: string; page: number;
};
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const gateways = ["", "sepay", "paddle", "vnpay", "momo", "zalopay"];
const statuses = ["", "pending", "success", "failed", "refunded"];

function validDate(value: string): boolean {
  return datePattern.test(value) && !Number.isNaN(new Date(`${value}T00:00:00+07:00`).getTime()) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

export function parseRevenueFilters(params: URLSearchParams, now = new Date()): RevenueFilters | null {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const today = `${byType.year}-${byType.month}-${byType.day}`;
  const fromDefault = new Date(`${today}T00:00:00Z`);
  fromDefault.setUTCDate(fromDefault.getUTCDate() - 29);
  const from = params.get("from") ?? fromDefault.toISOString().slice(0, 10);
  const to = params.get("to") ?? today;
  const group = params.get("group") ?? "day";
  const currency = params.get("currency") ?? "";
  const gateway = params.get("gateway") ?? "";
  const status = params.get("status") ?? "";
  const rawPage = params.get("page") ?? "1";
  if (!validDate(from) || !validDate(to) || from > to ||
    (new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) > 366 * 86_400_000 ||
    !["day", "month"].includes(group) || !["", "VND", "USD"].includes(currency) ||
    !gateways.includes(gateway) || !statuses.includes(status) || !/^[1-9]\d{0,5}$/.test(rawPage)) return null;
  return { from, to, group: group as "day" | "month", currency: currency as RevenueFilters["currency"], gateway, status, page: Number(rawPage) };
}

function bounds(filters: RevenueFilters) {
  const start = new Date(`${filters.from}T00:00:00+07:00`);
  const end = new Date(`${filters.to}T00:00:00+07:00`);
  end.setUTCDate(end.getUTCDate() + 1);
  return and(
    gte(schema.payments.createdAt, start), lt(schema.payments.createdAt, end),
    filters.currency ? eq(schema.payments.currency, filters.currency) : undefined,
    filters.gateway ? eq(schema.payments.gateway, filters.gateway as typeof schema.payments.gateway.enumValues[number]) : undefined,
  );
}

export async function getRevenueSummary(db: Db, filters: RevenueFilters) {
  const base = bounds(filters);
  const period = filters.group === "day" ? "YYYY-MM-DD" : "YYYY-MM";
  const bucket = sql<string>`to_char(${schema.payments.createdAt} AT TIME ZONE 'Asia/Ho_Chi_Minh', ${sql.raw(`'${period}'`)})`;
  const [totals, series] = await Promise.all([
    db.select({
      currency: schema.payments.currency,
      amount: sql<string>`coalesce(sum(${schema.payments.amount}), 0)::text`,
      payments: count(),
    }).from(schema.payments).where(and(base, eq(schema.payments.status, "success"))).groupBy(schema.payments.currency),
    db.select({
      bucket,
      currency: schema.payments.currency,
      amount: sql<string>`coalesce(sum(${schema.payments.amount}), 0)::text`,
      payments: count(),
    }).from(schema.payments).where(and(base, eq(schema.payments.status, "success")))
      .groupBy(bucket, schema.payments.currency)
      .orderBy(bucket),
  ]);
  return { totals, series };
}

export async function listAdminPayments(db: Db, filters: RevenueFilters, limit = 30, offset = (filters.page - 1) * limit) {
  const where = and(bounds(filters), filters.status ? eq(schema.payments.status, filters.status as typeof schema.payments.status.enumValues[number]) : undefined);
  const [rows, [total]] = await Promise.all([
    db.select({
      id: schema.payments.id, createdAt: schema.payments.createdAt,
      workspaceId: schema.payments.workspaceId, workspaceName: schema.workspaces.name,
      ownerEmail: schema.users.email, gateway: schema.payments.gateway,
      gatewayTxnId: schema.payments.gatewayTxnId, status: schema.payments.status,
      currency: schema.payments.currency, amount: schema.payments.amount,
      planTier: schema.payments.planTier, billingCycle: schema.payments.billingCycle,
      invoiceNumber: sql<string | null>`(select number from invoices where payment_id = ${schema.payments.id} order by issued_at desc limit 1)`,
    }).from(schema.payments)
      .innerJoin(schema.workspaces, eq(schema.workspaces.id, schema.payments.workspaceId))
      .innerJoin(schema.users, eq(schema.users.id, schema.workspaces.ownerId))
      .where(where).orderBy(desc(schema.payments.createdAt), desc(schema.payments.id)).limit(limit).offset(offset),
    db.select({ c: count() }).from(schema.payments).where(where),
  ]);
  return { rows, total: total?.c ?? 0 };
}
