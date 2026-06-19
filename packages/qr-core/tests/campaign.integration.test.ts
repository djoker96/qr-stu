import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import { eq } from "drizzle-orm";
import {
  createCampaign,
  getCampaign,
  listCampaigns,
  updateCampaign,
  deleteCampaign,
  attachQrToCampaign,
  detachQrFromCampaign,
  getCampaignReport,
} from "../src/campaign.ts";
import { createStatic } from "../src/qr.ts";

const url = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });

async function reachable(): Promise<boolean> {
  try { await sql`select 1`; return true; } catch { return false; }
}
const HAS_DB = await reachable();
const d = HAS_DB ? describe : describe.skip;

let wsId: string;
let ws2Id: string;

beforeAll(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE qr_scan_events, qr_destinations, qr_codes, campaigns, workspace_members, workspaces, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ email: `campaign_test${Date.now()}@x.vn` }).returning();
  const [ws] = await db.insert(schema.workspaces).values({ name: "WS-Campaign", ownerId: u!.id }).returning();
  wsId = ws!.id;
  const [ws2] = await db.insert(schema.workspaces).values({ name: "WS-Other", ownerId: u!.id }).returning();
  ws2Id = ws2!.id;
});

afterAll(async () => { await sql.end(); });

d("createCampaign", () => {
  test("creates campaign with status draft", async () => {
    const c = await createCampaign(db, { workspaceId: wsId, name: "Summer Sale" });
    expect(c.name).toBe("Summer Sale");
    expect(c.status).toBe("draft");
    expect(c.workspaceId).toBe(wsId);
  });

  test("creates campaign with dates", async () => {
    const start = new Date("2026-07-01");
    const end = new Date("2026-07-31");
    const c = await createCampaign(db, { workspaceId: wsId, name: "July Campaign", startDate: start, endDate: end });
    expect(c.startDate?.toISOString()).toBe(start.toISOString());
    expect(c.endDate?.toISOString()).toBe(end.toISOString());
  });

  test("rejects endDate <= startDate", async () => {
    await expect(
      createCampaign(db, {
        workspaceId: wsId,
        name: "Bad Dates",
        startDate: new Date("2026-07-31"),
        endDate: new Date("2026-07-01"),
      })
    ).rejects.toThrow("after startDate");
  });
});

d("getCampaign", () => {
  test("returns campaign by id + workspaceId", async () => {
    const c = await createCampaign(db, { workspaceId: wsId, name: "Find Me" });
    const found = await getCampaign(db, c.id, wsId);
    expect(found?.id).toBe(c.id);
  });

  test("cross-workspace returns undefined", async () => {
    const c = await createCampaign(db, { workspaceId: wsId, name: "Isolated" });
    const found = await getCampaign(db, c.id, ws2Id);
    expect(found).toBeUndefined();
  });
});

d("listCampaigns", () => {
  test("lists by workspace, search, status filter", async () => {
    await createCampaign(db, { workspaceId: wsId, name: "Alpha Campaign" });
    await db.insert(schema.campaigns).values({
      workspaceId: wsId,
      name: "Beta Campaign",
      status: "active",
    });

    const all = await listCampaigns(db, wsId);
    expect(all.total).toBeGreaterThanOrEqual(2);

    const search = await listCampaigns(db, wsId, { search: "Alpha" });
    expect(search.campaigns.every(c => c.name.includes("Alpha"))).toBe(true);

    const active = await listCampaigns(db, wsId, { status: "active" });
    expect(active.campaigns.every(c => c.status === "active")).toBe(true);
  });

  test("does not return other workspace campaigns", async () => {
    await createCampaign(db, { workspaceId: ws2Id, name: "Other WS Campaign" });
    const result = await listCampaigns(db, wsId);
    expect(result.campaigns.every(c => c.workspaceId === wsId)).toBe(true);
  });
});

d("updateCampaign", () => {
  test("updates name and status", async () => {
    const c = await createCampaign(db, { workspaceId: wsId, name: "To Update" });
    const updated = await updateCampaign(db, c.id, wsId, { name: "Updated Name", status: "active" });
    expect(updated.name).toBe("Updated Name");
    expect(updated.status).toBe("active");
  });

  test("cross-workspace update throws", async () => {
    const c = await createCampaign(db, { workspaceId: wsId, name: "Protected" });
    await expect(updateCampaign(db, c.id, ws2Id, { name: "Hacked" })).rejects.toThrow("not found");
  });
});

d("deleteCampaign", () => {
  test("deletes campaign and sets qr campaignId to null", async () => {
    const c = await createCampaign(db, { workspaceId: wsId, name: "To Delete" });
    const [qr] = await db.insert(schema.qrCodes).values({
      workspaceId: wsId,
      name: "QR in campaign",
      type: "static",
      contentType: "url",
      content: { url: "https://example.com" },
      slug: `slug-del-${Date.now()}`,
      campaignId: c.id,
    }).returning();

    await deleteCampaign(db, c.id, wsId);

    const gone = await getCampaign(db, c.id, wsId);
    expect(gone).toBeUndefined();

    // QR still exists, campaignId is null
    const [refreshedQr] = await db.select().from(schema.qrCodes).where(
      eq(schema.qrCodes.id, qr!.id)
    );
    expect(refreshedQr?.campaignId).toBeNull();
  });
});

d("attachQrToCampaign / detachQrFromCampaign", () => {
  test("attaches QR to campaign", async () => {
    const c = await createCampaign(db, { workspaceId: wsId, name: "Attach Test" });
    const [qr] = await db.insert(schema.qrCodes).values({
      workspaceId: wsId,
      name: "Attachable QR",
      type: "static",
      contentType: "url",
      content: { url: "https://example.com" },
      slug: `slug-att-${Date.now()}`,
    }).returning();

    await attachQrToCampaign(db, c.id, wsId, [qr!.id]);

    const [updated] = await db.select().from(schema.qrCodes).where(eq(schema.qrCodes.id, qr!.id));
    expect(updated?.campaignId).toBe(c.id);
  });

  test("detaches QR from campaign", async () => {
    const c = await createCampaign(db, { workspaceId: wsId, name: "Detach Test" });
    const [qr] = await db.insert(schema.qrCodes).values({
      workspaceId: wsId,
      name: "Detachable QR",
      type: "static",
      contentType: "url",
      content: { url: "https://example.com" },
      slug: `slug-det-${Date.now()}`,
      campaignId: c.id,
    }).returning();

    await detachQrFromCampaign(db, c.id, wsId, [qr!.id]);

    const [updated] = await db.select().from(schema.qrCodes).where(eq(schema.qrCodes.id, qr!.id));
    expect(updated?.campaignId).toBeNull();
  });

  test("attach cross-workspace QR does nothing (scope enforced)", async () => {
    const c = await createCampaign(db, { workspaceId: wsId, name: "Cross WS Attach" });
    const [qr] = await db.insert(schema.qrCodes).values({
      workspaceId: ws2Id,
      name: "Other WS QR",
      type: "static",
      contentType: "url",
      content: { url: "https://example.com" },
      slug: `slug-cross-${Date.now()}`,
    }).returning();

    await attachQrToCampaign(db, c.id, wsId, [qr!.id]);

    const [refreshed] = await db.select().from(schema.qrCodes).where(eq(schema.qrCodes.id, qr!.id));
    // Different workspace QR not touched
    expect(refreshed?.campaignId).toBeNull();
  });
});

d("getCampaignReport", () => {
  test("empty campaign returns zeros", async () => {
    const c = await createCampaign(db, { workspaceId: wsId, name: "Empty Report" });
    const report = await getCampaignReport(db, c.id, wsId);
    expect(report.totalScans).toBe(0);
    expect(report.uniqueScans).toBe(0);
    expect(report.topQrs).toHaveLength(0);
    expect(report.dailyTrend).toHaveLength(0);
  });

  test("aggregates scan events for campaign QRs", async () => {
    const c = await createCampaign(db, { workspaceId: wsId, name: "Scan Report" });
    const [qr] = await db.insert(schema.qrCodes).values({
      workspaceId: wsId,
      name: "Report QR",
      type: "dynamic",
      contentType: "url",
      content: { url: "https://example.com" },
      slug: `slug-rpt-${Date.now()}`,
      campaignId: c.id,
    }).returning();

    const scanTime = new Date("2026-06-15T10:00:00Z");
    await db.insert(schema.qrScanEvents).values([
      { qrId: qr!.id, visitorHash: "hash1", scannedAt: scanTime },
      { qrId: qr!.id, visitorHash: "hash2", scannedAt: scanTime },
      { qrId: qr!.id, visitorHash: "hash1", scannedAt: scanTime }, // duplicate visitor
    ]);

    const report = await getCampaignReport(db, c.id, wsId, {
      from: new Date("2026-06-01"),
      to: new Date("2026-06-30"),
    });

    expect(report.totalScans).toBe(3);
    expect(report.uniqueScans).toBe(2);
    expect(report.topQrs).toHaveLength(1);
    expect(report.topQrs[0]!.scanCount).toBe(3);
    expect(report.dailyTrend.length).toBeGreaterThan(0);
  });

  test("cross-workspace campaign report throws", async () => {
    const c = await createCampaign(db, { workspaceId: wsId, name: "Isolated Report" });
    await expect(getCampaignReport(db, c.id, ws2Id)).rejects.toThrow("Campaign not found");
  });
});
