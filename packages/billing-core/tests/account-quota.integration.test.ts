import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import {
  accountCampaignCount,
  accountQrCounts,
  accountScanCount,
  accountTier,
  accountUsage,
  accountWorkspaceCount,
  workspaceAccountTier,
} from "../src/quota/account.ts";

const url = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });

async function reachable() {
  try {
    await sql`select 1`;
    return true;
  } catch {
    return false;
  }
}
const HAS_DB = await reachable();
const d = HAS_DB ? describe : describe.skip;

let owner: string;
let other: string;
let wsA: string;
let wsB: string;
let wsOther: string;

const PERIOD = "2026-07";

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE usage_counters, campaigns, qr_codes, subscriptions, workspace_members, workspaces, users RESTART IDENTITY CASCADE`;

  const [u1] = await db.insert(schema.users).values({ email: "owner@acc.vn" }).returning();
  const [u2] = await db.insert(schema.users).values({ email: "other@acc.vn" }).returning();
  owner = u1!.id;
  other = u2!.id;

  const rows = await db
    .insert(schema.workspaces)
    .values([
      { name: "A", ownerId: owner },
      { name: "B", ownerId: owner },
      { name: "Other", ownerId: other },
    ])
    .returning();
  wsA = rows[0]!.id;
  wsB = rows[1]!.id;
  wsOther = rows[2]!.id;
});

afterAll(async () => {
  await sql.end();
});

d("hạn mức theo tài khoản", () => {
  test("accountTier lấy tier CAO NHẤT trong các workspace user sở hữu", async () => {
    expect(await accountTier(db, owner)).toBe("free"); // chưa có subscription

    await db.insert(schema.subscriptions).values([
      { workspaceId: wsA, planTier: "free" },
      { workspaceId: wsB, planTier: "business" },
    ]);

    expect(await accountTier(db, owner)).toBe("business");
    // workspace A tuy là free nhưng thuộc tài khoản business → hưởng business
    expect(await workspaceAccountTier(db, wsA)).toBe("business");
  });

  test("QR cộng dồn mọi workspace cùng chủ, loại archived, không lẫn tài khoản khác", async () => {
    await db.insert(schema.qrCodes).values([
      { workspaceId: wsA, type: "static", status: "active", name: "a1" },
      { workspaceId: wsA, type: "dynamic", status: "active", name: "a2", slug: "s1" },
      { workspaceId: wsB, type: "dynamic", status: "active", name: "b1", slug: "s2" },
      { workspaceId: wsB, type: "dynamic", status: "archived", name: "b2", slug: "s3" },
      { workspaceId: wsOther, type: "dynamic", status: "active", name: "o1", slug: "s4" },
    ]);

    expect(await accountQrCounts(db, owner)).toEqual({ total: 3, dynamic: 2 });
    expect(await accountQrCounts(db, other)).toEqual({ total: 1, dynamic: 1 });
  });

  test("workspace + chiến dịch đếm theo tài khoản", async () => {
    await db.insert(schema.campaigns).values([
      { workspaceId: wsA, name: "c1" },
      { workspaceId: wsB, name: "c2" },
      { workspaceId: wsOther, name: "c3" },
    ]);

    expect(await accountWorkspaceCount(db, owner)).toBe(2);
    expect(await accountWorkspaceCount(db, other)).toBe(1);
    expect(await accountCampaignCount(db, owner)).toBe(2);
    expect(await accountCampaignCount(db, other)).toBe(1);
  });

  test("lượt quét cộng dồn theo kỳ, không lẫn kỳ khác", async () => {
    await db.insert(schema.usageCounters).values([
      { workspaceId: wsA, period: PERIOD, scanCount: 400 },
      { workspaceId: wsB, period: PERIOD, scanCount: 350 },
      { workspaceId: wsB, period: "2026-06", scanCount: 9_999 },
      { workspaceId: wsOther, period: PERIOD, scanCount: 100 },
    ]);

    expect(await accountScanCount(db, owner, PERIOD)).toBe(750);
    expect(await accountScanCount(db, other, PERIOD)).toBe(100);
  });

  test("accountUsage gom đủ 6 chiều", async () => {
    await db.insert(schema.qrCodes).values([
      { workspaceId: wsA, type: "static", status: "active", name: "a1" },
      { workspaceId: wsB, type: "dynamic", status: "active", name: "b1", slug: "s9" },
    ]);
    await db.insert(schema.campaigns).values({ workspaceId: wsA, name: "c1" });
    await db
      .insert(schema.usageCounters)
      .values({ workspaceId: wsA, period: PERIOD, scanCount: 12 });
    await db
      .insert(schema.workspaceMembers)
      .values({ workspaceId: wsA, userId: owner, role: "owner" });

    expect(await accountUsage(db, owner, PERIOD)).toEqual({
      workspaces: 2,
      qrTotal: 2,
      dynamicQr: 1,
      campaigns: 1,
      scans: 12,
      seats: 1,
    });
  });
});
