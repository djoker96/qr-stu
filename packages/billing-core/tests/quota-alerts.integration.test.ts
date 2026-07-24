import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import { checkQuotaAlerts } from "../src/quota/alerts.ts";

const url = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });

async function reachable(): Promise<boolean> {
  try {
    await sql`select 1`;
    return true;
  } catch {
    return false;
  }
}

const hasDb = await reachable();
const d = hasDb ? describe : describe.skip;

beforeEach(async () => {
  if (!hasDb) return;
  await sql`TRUNCATE usage_counters, subscriptions, workspaces, users RESTART IDENTITY CASCADE`;
});

afterAll(async () => {
  await sql.end();
});

d("quota alerts", () => {
  test("cảnh báo khi Dynamic QR đạt giới hạn dù chưa có lượt scan", async () => {
    const [user] = await db.insert(schema.users).values({ email: "quota@x.vn" }).returning();
    const [workspace] = await db
      .insert(schema.workspaces)
      .values({ name: "Quota", ownerId: user!.id })
      .returning();
    await db.insert(schema.subscriptions).values({
      workspaceId: workspace!.id,
      planTier: "free",
      status: "active",
    });
    await db.insert(schema.usageCounters).values({
      workspaceId: workspace!.id,
      period: "2026-07",
      dynamicQrCount: 3,
      scanCount: 0,
    });

    const alerts = await checkQuotaAlerts(db);

    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.warnings).toContain("Dynamic QR usage at 100% (3/3)");
  });
});
