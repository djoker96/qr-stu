import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import type { AnalyticsData } from "../lib/analytics.ts";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("Analytics isolation tests require an isolated TEST_DATABASE_URL");
process.env.DATABASE_URL = url;
const sql = postgres(url, { max: 2, onnotice: () => {} });
const db = drizzle(sql, { schema });
await sql`select 1`;

let readerId: string;
let tier: "free" | "premium" = "premium";
mock.module("../lib/auth-guard.ts", () => ({ requireUser: async () => ({ id: readerId }) }));
mock.module("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
mock.module("next/dynamic", () => ({ default: () => () => null }));
const billing = await import("@qr/billing-core");
mock.module("@qr/billing-core", () => ({ ...billing, workspaceAccountTier: async () => tier }));
const { getWorkspaceAnalytics } = await import("../lib/analytics.ts");
const { default: AnalyticsPage } = await import("../app/(app)/workspaces/[id]/analytics/page.tsx");

const NOW = new Date();
const SCAN_TIME = new Date(NOW.getTime() - 60_000);
let workspaceA: string;
let workspaceB: string;
let emptyWorkspace: string;
let ownerB: string;
let qrA: string;
let qrB: string;

function assertNoForeign(data: AnalyticsData) {
  const serialized = JSON.stringify(data);
  expect(serialized).not.toContain("FOREIGN_ONLY");
  expect(serialized).not.toContain(qrB);
  expect(data.qrs.every((q) => q.id !== qrB)).toBe(true);
}

async function render(qr?: string) {
  return AnalyticsPage({
    params: Promise.resolve({ id: workspaceA }),
    searchParams: Promise.resolve(qr ? { qr } : {}),
  });
}

beforeEach(async () => {
  await sql`TRUNCATE users RESTART IDENTITY CASCADE`;
  tier = "premium";
  const [a, b] = await db.insert(schema.users).values([
    { email: "analytics-a@example.com", emailVerifiedAt: NOW },
    { email: "analytics-b@example.com", emailVerifiedAt: NOW },
  ]).returning();
  readerId = a!.id;
  ownerB = b!.id;
  const [wa, wb, empty] = await db.insert(schema.workspaces).values([
    { ownerId: a!.id, name: "Workspace A" }, { ownerId: b!.id, name: "Workspace B" },
    { ownerId: a!.id, name: "Empty workspace" },
  ]).returning();
  workspaceA = wa!.id;
  workspaceB = wb!.id;
  emptyWorkspace = empty!.id;
  await db.insert(schema.workspaceMembers).values([
    { workspaceId: workspaceA, userId: readerId, role: "owner" },
    { workspaceId: workspaceB, userId: ownerB, role: "owner" },
  ]);
  const [qa, qb] = await db.insert(schema.qrCodes).values([
    { workspaceId: workspaceA, type: "dynamic", status: "active", name: "Owned QR", contentType: "url",
      content: { url: "https://example.com/a" }, createdAt: new Date("2020-01-01") },
    { workspaceId: workspaceB, type: "dynamic", status: "active", name: "FOREIGN_ONLY_QR", contentType: "url",
      content: { url: "https://example.com/b" } },
  ]).returning();
  qrA = qa!.id;
  qrB = qb!.id;
  await db.insert(schema.qrScanEvents).values([
    ...[1, 2].map(() => ({ qrId: qrA, visitorHash: "owned-visitor", isBot: false,
      scannedAt: SCAN_TIME, device: "mobile", os: "owned-os", country: "VN", browser: "owned-browser" })),
    { qrId: qrA, visitorHash: "owned-bot", isBot: true, scannedAt: NOW },
    ...Array.from({ length: 7 }, (_, i) => ({ qrId: qrB, visitorHash: `FOREIGN_ONLY_VISITOR_${i}`, isBot: false,
      scannedAt: SCAN_TIME, device: "FOREIGN_ONLY_DEVICE", os: "FOREIGN_ONLY_OS",
      country: "US", browser: "FOREIGN_ONLY_BROWSER" })),
  ]);
});

afterAll(async () => { await sql.end(); });

describe("workspace analytics isolation", () => {
  test("a foreign QR filter cannot expose any aggregate, breakdown or recent record", async () => {
    const data = await getWorkspaceAnalytics(workspaceA, [qrB], NOW);
    expect(Object.values(data.stats).every((value) => value === 0)).toBe(true);
    for (const series of [data.daily, data.weekly, data.monthly]) {
      expect(series.every((bucket) => bucket.total === 0 && bucket.unique === 0)).toBe(true);
    }
    for (const breakdown of [data.byDevice, data.byOs, data.byCountry, data.byCity, data.recent]) {
      expect(breakdown).toHaveLength(0);
    }
    expect(data.byHour.every((bucket) => bucket.value === 0)).toBe(true);
    assertNoForeign(data);
  });

  test("mixed filters intersect with workspace ownership across all result fields", async () => {
    const data = await getWorkspaceAnalytics(workspaceA, [qrA, qrB, qrA], NOW);
    expect(data.stats.totalScans).toBe(2);
    expect(data.stats.uniqueScans).toBe(1);
    expect(data.stats.last30).toBe(2);
    expect(data.daily.reduce((n, bucket) => n + bucket.total, 0)).toBe(2);
    expect(data.weekly.reduce((n, bucket) => n + bucket.total, 0)).toBe(2);
    expect(data.monthly.reduce((n, bucket) => n + bucket.total, 0)).toBe(2);
    expect(data.byDevice).toEqual([{ name: "mobile", value: 2 }]);
    expect(data.byCountry).toEqual([{ name: "VN", value: 2 }]);
    expect(data.byHour.reduce((n, bucket) => n + bucket.value, 0)).toBe(2);
    expect(data.recent).toHaveLength(2);
    assertNoForeign(data);
  });

  test("missing or malformed requested IDs never fall back to all workspace scans", async () => {
    for (const filter of [[crypto.randomUUID()], ["not-a-uuid"], [qrB, "not-a-uuid"]]) {
      const data = await getWorkspaceAnalytics(workspaceA, filter, NOW);
      expect(data.stats.totalScans).toBe(0);
      expect(data.recent).toHaveLength(0);
      assertNoForeign(data);
    }
    const empty = await getWorkspaceAnalytics(emptyWorkspace, [qrB], NOW);
    expect(empty.qrs).toHaveLength(0);
    expect(empty.stats.totalScans).toBe(0);
    expect(empty.recent).toHaveLength(0);
  });

  test("unfiltered totals are independent of the 100-chip presentation limit", async () => {
    const extra = await db.insert(schema.qrCodes).values(Array.from({ length: 100 }, (_, i) => ({
      workspaceId: workspaceA, type: "dynamic" as const, status: "active" as const,
      name: `Extra QR ${i}`, contentType: "url", content: { url: "https://example.com/extra" },
      createdAt: new Date("2025-01-01"),
    }))).returning();
    await db.insert(schema.qrScanEvents).values({
      qrId: extra[0]!.id, visitorHash: "another-owned-visitor", isBot: false, scannedAt: NOW,
    });
    const data = await getWorkspaceAnalytics(workspaceA, undefined, NOW);
    expect(data.qrs).toHaveLength(100);
    expect(data.qrs.some((q) => q.id === qrA)).toBe(false);
    expect(data.stats.totalScans).toBe(3);
    expect(data.stats.uniqueScans).toBe(2);
    expect((await getWorkspaceAnalytics(workspaceA, [qrA], NOW)).stats.totalScans).toBe(2);
    assertNoForeign(data);
  });

  for (const accountTier of ["free", "premium"] as const) {
    test(`${accountTier} page never serializes foreign scans`, async () => {
      tier = accountTier;
      const element = await render(qrB);
      const data = element.props.data as AnalyticsData;
      expect(data.stats.totalScans).toBe(0);
      expect(data.recent).toHaveLength(0);
      assertNoForeign(data);
    });
  }

  test("free page removes advanced data while premium keeps only owned data", async () => {
    tier = "free";
    const free = await render(qrA);
    expect(free.props.data.byCountry).toHaveLength(0);
    expect(free.props.data.recent).toHaveLength(0);
    tier = "premium";
    const premium = await render(qrA);
    expect(premium.props.data.byCountry).toEqual([{ name: "VN", value: 2 }]);
    expect(premium.props.data.recent).toHaveLength(2);
    assertNoForeign(premium.props.data);
  });

  test("non-members are rejected before analytics are serialized", async () => {
    readerId = ownerB;
    await expect(render(qrA)).rejects.toThrow("redirect:/workspaces");
  });
});
