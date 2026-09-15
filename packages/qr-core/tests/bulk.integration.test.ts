import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { createStatic, createDynamic, getQr, QrNotFoundError } from "../src/qr.ts";
import {
  bulkDelete,
  bulkTag,
  bulkPause,
  bulkArchive,
  bulkMoveToFolder,
  bulkAssignToCampaign,
  BulkTargetNotFoundError,
} from "../src/bulk.ts";
import type { CacheSync, CachedQrPayload } from "../src/cache.ts";

const url = process.env.TEST_DATABASE_URL ?? "";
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

class SpyCache implements CacheSync {
  invalidations: string[] = [];
  async put(_s: string, _q: CachedQrPayload) {}
  async invalidate(slug: string) {
    this.invalidations.push(slug);
  }
}

let wsA: string;
let wsB: string;
let owner: string;

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE qr_destinations, qr_codes, subscriptions, workspaces, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ email: "o@x.vn" }).returning();
  owner = u!.id;
  const [a] = await db.insert(schema.workspaces).values({ name: "A", ownerId: owner }).returning();
  const [b] = await db.insert(schema.workspaces).values({ name: "B", ownerId: owner }).returning();
  wsA = a!.id;
  wsB = b!.id;
  await db.insert(schema.subscriptions).values({ workspaceId: wsA, planTier: "pro", status: "active" });
});
afterAll(async () => {
  await sql.end();
});

d("bulk actions (Task 8)", () => {
  test("bulkDelete xoá vĩnh viễn cả dynamic và static", async () => {
    const cache = new SpyCache();
    const dyn = await createDynamic(db, cache, { workspaceId: wsA, name: "D", destination: "https://x.vn" });
    const stat = await createStatic(db, { workspaceId: wsA, name: "S", contentType: "text", content: { text: "x" } });
    const r = await bulkDelete(db, cache, wsA, [dyn.id, stat.id]);
    expect(r.affected).toBe(2);
    expect(getQr(db, wsA, dyn.id)).rejects.toThrow(QrNotFoundError);
    expect(getQr(db, wsA, stat.id)).rejects.toThrow(QrNotFoundError);
  });

  test("bulk scope: bỏ qua id không thuộc workspace", async () => {
    const cache = new SpyCache();
    const inA = await createStatic(db, { workspaceId: wsA, name: "A", contentType: "text", content: { text: "x" } });
    const inB = await createStatic(db, { workspaceId: wsB, name: "B", contentType: "text", content: { text: "x" } });
    const r = await bulkDelete(db, cache, wsA, [inA.id, inB.id]);
    expect(r.affected).toBe(1);
    expect(r.skipped).toBe(1);
    // QR của wsB không bị đụng
    expect(await getQr(db, wsB, inB.id)).toBeDefined();
  });

  test("bulkTag merge unique", async () => {
    const a = await createStatic(db, { workspaceId: wsA, name: "A", contentType: "text", content: { text: "x" }, tags: ["old"] });
    await bulkTag(db, wsA, [a.id], ["sale", "old"]);
    const updated = await getQr(db, wsA, a.id);
    expect(updated.tags.sort()).toEqual(["old", "sale"]);
  });

  test("bulkPause chỉ dynamic", async () => {
    const cache = new SpyCache();
    const dyn = await createDynamic(db, cache, { workspaceId: wsA, name: "D", destination: "https://x.vn" });
    const r = await bulkPause(db, cache, wsA, [dyn.id]);
    expect(r.affected).toBe(1);
    expect((await getQr(db, wsA, dyn.id)).status).toBe("paused");
  });

  test("bulkArchive", async () => {
    const cache = new SpyCache();
    const dyn = await createDynamic(db, cache, { workspaceId: wsA, name: "D", destination: "https://x.vn" });
    await bulkArchive(db, cache, wsA, [dyn.id]);
    expect((await getQr(db, wsA, dyn.id)).status).toBe("archived");
  });

  test("bulkMoveToFolder chuyển nhiều QR và thay thế thư mục cũ", async () => {
    const [oldFolder] = await db.insert(schema.folders).values({ workspaceId: wsA, name: "Old" }).returning();
    const [newFolder] = await db.insert(schema.folders).values({ workspaceId: wsA, name: "New" }).returning();
    const first = await createStatic(db, { workspaceId: wsA, name: "A", contentType: "text", content: { text: "x" }, folderId: oldFolder!.id });
    const second = await createStatic(db, { workspaceId: wsA, name: "B", contentType: "text", content: { text: "x" } });

    const result = await bulkMoveToFolder(db, wsA, [first.id, second.id], newFolder!.id);

    expect(result).toEqual({ affected: 2, skipped: 0 });
    expect((await getQr(db, wsA, first.id)).folderId).toBe(newFolder!.id);
    expect((await getQr(db, wsA, second.id)).folderId).toBe(newFolder!.id);
  });

  test("bulkAssignToCampaign chuyển chiến dịch và bỏ qua QR workspace khác", async () => {
    const [oldCampaign] = await db.insert(schema.campaigns).values({ workspaceId: wsA, name: "Old" }).returning();
    const [newCampaign] = await db.insert(schema.campaigns).values({ workspaceId: wsA, name: "New" }).returning();
    const inA = await createStatic(db, { workspaceId: wsA, name: "A", contentType: "text", content: { text: "x" } });
    await db.update(schema.qrCodes).set({ campaignId: oldCampaign!.id }).where(eq(schema.qrCodes.id, inA.id));
    const inB = await createStatic(db, { workspaceId: wsB, name: "B", contentType: "text", content: { text: "x" } });

    const result = await bulkAssignToCampaign(db, wsA, [inA.id, inB.id], newCampaign!.id);

    expect(result).toEqual({ affected: 1, skipped: 1 });
    expect((await getQr(db, wsA, inA.id)).campaignId).toBe(newCampaign!.id);
    expect((await getQr(db, wsB, inB.id)).campaignId).toBeNull();
  });

  test("không cho dùng thư mục hoặc chiến dịch của workspace khác", async () => {
    const [foreignFolder] = await db.insert(schema.folders).values({ workspaceId: wsB, name: "Foreign" }).returning();
    const [foreignCampaign] = await db.insert(schema.campaigns).values({ workspaceId: wsB, name: "Foreign" }).returning();
    const qr = await createStatic(db, { workspaceId: wsA, name: "A", contentType: "text", content: { text: "x" } });

    expect(bulkMoveToFolder(db, wsA, [qr.id], foreignFolder!.id)).rejects.toBeInstanceOf(BulkTargetNotFoundError);
    expect(bulkAssignToCampaign(db, wsA, [qr.id], foreignCampaign!.id)).rejects.toBeInstanceOf(BulkTargetNotFoundError);
  });
});
