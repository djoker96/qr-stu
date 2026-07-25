import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { searchWorkspace, escapeLike } from "../src/search.ts";
import { createStatic, createDynamic } from "../src/qr.ts";
import { createCampaign, listCampaigns } from "../src/campaign.ts";
import type { CacheSync, CachedQrPayload } from "../src/cache.ts";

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

class NoopCache implements CacheSync {
  async put(_slug: string, _qr: CachedQrPayload) {}
  async invalidate(_slug: string) {}
}
const cache = new NoopCache();

let wsA: string;
let wsB: string;

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE qr_scan_events, qr_destinations, qr_codes, campaigns, subscriptions, workspace_members, workspaces, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ email: "o@x.vn" }).returning();
  const [a] = await db.insert(schema.workspaces).values({ name: "A", ownerId: u!.id }).returning();
  const [b] = await db.insert(schema.workspaces).values({ name: "B", ownerId: u!.id }).returning();
  wsA = a!.id;
  wsB = b!.id;
  await db.insert(schema.subscriptions).values({ workspaceId: wsA, planTier: "pro", status: "active" });
  await db.insert(schema.subscriptions).values({ workspaceId: wsB, planTier: "pro", status: "active" });
});
afterAll(async () => {
  await sql.end();
});

test("escapeLike vô hiệu wildcard của người dùng", () => {
  expect(escapeLike("100%_a\\b")).toBe("100\\%\\_a\\\\b");
});

d("searchWorkspace", () => {
  test("query rỗng → không query DB, trả 3 nhóm rỗng", async () => {
    expect(await searchWorkspace(db, wsA, "   ")).toEqual({ qr: [], campaigns: [], links: [] });
  });

  test("khớp tên QR, khớp tên chiến dịch, khớp URL đích", async () => {
    await createStatic(db, { workspaceId: wsA, name: "Menu quán", contentType: "text", content: { text: "x" } });
    await createCampaign(db, { workspaceId: wsA, name: "Menu Tet 2026" });
    await createDynamic(db, cache, { workspaceId: wsA, name: "Poster", destination: "https://shop.vn/menu-moi" });

    const res = await searchWorkspace(db, wsA, "menu");
    expect(res.qr.map((r) => r.name)).toEqual(["Menu quán"]);
    expect(res.campaigns.map((r) => r.name)).toEqual(["Menu Tet 2026"]);
    expect(res.links.map((r) => r.url)).toEqual(["https://shop.vn/menu-moi"]);
  });

  test("khớp theo slug ngắn của link", async () => {
    const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "Poster", destination: "https://x.vn" });
    const res = await searchWorkspace(db, wsA, qr.slug!.slice(0, 4));
    expect(res.links.map((r) => r.slug)).toEqual([qr.slug]);
  });

  test("QR khớp cả tên lẫn URL chỉ hiện 1 lần ở nhóm QR", async () => {
    await createDynamic(db, cache, { workspaceId: wsA, name: "shop", destination: "https://shop.vn/a" });
    const res = await searchWorkspace(db, wsA, "shop");
    expect(res.qr.length).toBe(1);
    expect(res.links).toEqual([]);
  });

  test("không rò rỉ dữ liệu workspace khác", async () => {
    await createStatic(db, { workspaceId: wsB, name: "Menu quán", contentType: "text", content: { text: "x" } });
    await createCampaign(db, { workspaceId: wsB, name: "Menu Tet" });
    const res = await searchWorkspace(db, wsA, "menu");
    expect(res).toEqual({ qr: [], campaigns: [], links: [] });
  });

  test("bỏ QR đã lưu trữ", async () => {
    const qr = await createStatic(db, { workspaceId: wsA, name: "Menu cũ", contentType: "text", content: { text: "x" } });
    await db.update(schema.qrCodes).set({ status: "archived" }).where(eq(schema.qrCodes.id, qr.id));
    expect((await searchWorkspace(db, wsA, "menu")).qr).toEqual([]);
  });

  test("không phân biệt hoa thường, và % của người dùng không match tất cả", async () => {
    await createStatic(db, { workspaceId: wsA, name: "MENU quán", contentType: "text", content: { text: "x" } });
    expect((await searchWorkspace(db, wsA, "menu")).qr.length).toBe(1);
    expect((await searchWorkspace(db, wsA, "%")).qr).toEqual([]);
  });

  test("listCampaigns cũng không phân biệt hoa thường (regression)", async () => {
    await createCampaign(db, { workspaceId: wsA, name: "Tet 2026" });
    expect((await listCampaigns(db, wsA, { search: "tet" })).total).toBe(1);
    expect((await listCampaigns(db, wsA, { search: "%" })).total).toBe(0);
  });
});
