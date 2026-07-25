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
  await sql`TRUNCATE usage_counters, qr_codes, subscriptions, workspaces, users RESTART IDENTITY CASCADE`;
});

afterAll(async () => {
  await sql.end();
});

d("quota alerts", () => {
  // dynamic_qr_count trong usage_counters không bao giờ được ghi → alert đếm QR động đang sống.
  test("cảnh báo khi Dynamic QR đạt giới hạn dù chưa có lượt scan", async () => {
    const [user] = await db.insert(schema.users).values({ email: "quota@x.vn" }).returning();
    const [workspace] = await db
      .insert(schema.workspaces)
      .values({ name: "Quota", ownerId: user!.id })
      .returning();
    await db.insert(schema.subscriptions).values({
      workspaceId: workspace!.id,
      planTier: "pro",
      status: "active",
    });
    // Pro = 50 QR động → tạo đủ 50 để chạm 100%.
    await db.insert(schema.qrCodes).values(
      Array.from({ length: 50 }, (_, i) => ({
        workspaceId: workspace!.id,
        type: "dynamic" as const,
        status: "active" as const,
        name: `d${i}`,
        slug: `alert-${i}`,
      })),
    );
    await db.insert(schema.usageCounters).values({
      workspaceId: workspace!.id,
      period: "2026-07",
      dynamicQrCount: 0,
      scanCount: 1,
    });

    const alerts = await checkQuotaAlerts(db);

    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.warnings).toContain("Dynamic QR usage at 100% (50/50)");
  });
});
