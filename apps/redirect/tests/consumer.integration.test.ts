import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { and, eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { processScanEvents } from "../src/scan-consumer.ts";
import type { ScanEvent } from "../src/index.ts";
import { processScanEnvelopes } from "@qr/qr-core";

const url = process.env.TEST_DATABASE_URL ?? "";
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });
const IS_DEDICATED_TEST_DB = /qr_saas_test(?:\?|$)/.test(url);

async function reachable() {
  try {
    await sql`select 1`;
    return true;
  } catch {
    return false;
  }
}
const HAS_DB = IS_DEDICATED_TEST_DB && await reachable();
const d = HAS_DB ? describe : describe.skip;

let wsId: string;
let qrId: string;
const PERIOD = "2026-06";

async function scanCount(): Promise<number> {
  const c = await db.query.usageCounters.findFirst({
    where: and(eq(schema.usageCounters.workspaceId, wsId), eq(schema.usageCounters.period, PERIOD)),
  });
  return c?.scanCount ?? 0;
}

const ev = (over: Partial<ScanEvent> = {}): ScanEvent => ({
  qrId,
  isBot: false,
  visitorHash: "vh",
  country: "VN",
  ua: "Mozilla/5.0 (iPhone) Safari/604.1",
  ts: "2026-06-14T10:00:00.000Z",
  ...over,
});

beforeAll(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE qr_scan_events, usage_counters, qr_destinations, qr_codes, subscriptions, workspaces, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ email: `sc${Date.now()}@x.vn` }).returning();
  const [ws] = await db.insert(schema.workspaces).values({ name: "WS", ownerId: u!.id }).returning();
  wsId = ws!.id;
  await db.insert(schema.subscriptions).values({ workspaceId: wsId, planTier: "free", status: "active" });
  const [qr] = await db.insert(schema.qrCodes).values({ workspaceId: wsId, type: "dynamic", status: "active", name: "QR", slug: `sc${Date.now()}` }).returning();
  qrId = qr!.id;
});

afterAll(async () => {
  await sql.end();
});

d("scan consumer (Task 6, real Postgres)", () => {
  test("non-bot -> lưu event + tăng quota; parse UA", async () => {
    await processScanEvents(db, [ev()]);
    const rows = await db.select().from(schema.qrScanEvents).where(eq(schema.qrScanEvents.qrId, qrId));
    expect(rows.length).toBe(1);
    expect(rows[0]!.isBot).toBe(false);
    expect(rows[0]!.device).toBe("mobile");
    expect(rows[0]!.os).toBe("iOS");
    expect(await scanCount()).toBe(1);
  });

  test("bot -> lưu event nhưng KHÔNG tăng quota", async () => {
    const before = await scanCount();
    await processScanEvents(db, [ev({ isBot: true })]);
    const bots = await db.select().from(schema.qrScanEvents).where(and(eq(schema.qrScanEvents.qrId, qrId), eq(schema.qrScanEvents.isBot, true)));
    expect(bots.length).toBe(1);
    expect(await scanCount()).toBe(before); // không đổi
  });

  test("retry cùng message id chỉ lưu và tính quota một lần", async () => {
    const before = await scanCount();
    const envelope = { messageId: `dedupe-${Date.now()}`, event: ev({ ts: "2026-06-15T10:00:00.000Z" }) };
    await processScanEnvelopes(db, [envelope]);
    await processScanEnvelopes(db, [envelope]);
    const rows = await db.select().from(schema.qrScanEvents).where(eq(schema.qrScanEvents.messageId, envelope.messageId));
    expect(rows).toHaveLength(1);
    expect(await scanCount()).toBe(before + 1);
  });

  test("vượt quota free (1000) -> không tăng counter nữa", async () => {
    // set counter = limit
    await db
      .insert(schema.usageCounters)
      .values({ workspaceId: wsId, period: PERIOD, scanCount: 1000 })
      .onConflictDoUpdate({ target: [schema.usageCounters.workspaceId, schema.usageCounters.period], set: { scanCount: 1000 } });
    await processScanEvents(db, [ev()]);
    expect(await scanCount()).toBe(1000); // capped, không vượt
  });

  test("QR không tồn tại -> bỏ qua, không lỗi", async () => {
    await processScanEvents(db, [ev({ qrId: "00000000-0000-0000-0000-000000000000" })]);
    // không throw là pass
    expect(true).toBe(true);
  });
});
