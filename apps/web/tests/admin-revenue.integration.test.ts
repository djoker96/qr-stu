import { afterAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import { getRevenueSummary, listAdminPayments, parseRevenueFilters } from "../lib/admin-revenue";

const url = process.env.TEST_DATABASE_URL ?? "";
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });
const hasDb = await sql`select 1`.then(() => true, () => false);
const suite = hasDb ? describe : describe.skip;
afterAll(async () => { await sql.end(); });

suite("manager revenue on test database", () => {
  test("separates currencies and local date, excludes failed payments, and counts invoiced payments once", async () => {
    await sql`TRUNCATE invoices, payments, workspaces, users RESTART IDENTITY CASCADE`;
    const [owner] = await db.insert(schema.users).values({ email: "revenue-test@example.com" }).returning();
    const [workspace] = await db.insert(schema.workspaces).values({ name: "Revenue test", ownerId: owner!.id }).returning();
    const [vnd] = await db.insert(schema.payments).values({ workspaceId: workspace!.id, gateway: "sepay", currency: "VND", amount: 120_000, status: "success", createdAt: new Date("2026-09-23T17:00:00Z") }).returning();
    await db.insert(schema.payments).values([
      { workspaceId: workspace!.id, gateway: "sepay", currency: "VND", amount: 999_000, status: "success", createdAt: new Date("2026-09-23T16:59:59Z") },
      { workspaceId: workspace!.id, gateway: "paddle", currency: "USD", amount: 1999, status: "success", createdAt: new Date("2026-09-24T03:00:00Z") },
      { workspaceId: workspace!.id, gateway: "sepay", currency: "VND", amount: 500_000, status: "failed", createdAt: new Date("2026-09-24T03:00:00Z") },
    ]);
    await db.insert(schema.invoices).values([
      { workspaceId: workspace!.id, paymentId: vnd!.id, number: "REVENUE-TEST-1", amount: 120_000, currency: "VND" },
      { workspaceId: workspace!.id, paymentId: vnd!.id, number: "REVENUE-TEST-2", amount: 120_000, currency: "VND" },
    ]);
    const filters = parseRevenueFilters(new URLSearchParams("from=2026-09-24&to=2026-09-24"))!;
    const summary = await getRevenueSummary(db, filters);
    expect(Object.fromEntries(summary.totals.map((row) => [row.currency, row.amount]))).toEqual({ VND: "120000", USD: "1999" });
    expect(summary.series.map((row) => row.bucket)).toEqual(["2026-09-24", "2026-09-24"]);
    const listed = await listAdminPayments(db, filters);
    expect(listed.total).toBe(3);
    expect(listed.rows.filter((row) => row.id === vnd!.id)).toHaveLength(1);
  });
});
