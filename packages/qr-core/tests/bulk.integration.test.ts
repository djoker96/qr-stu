import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { createStatic, createDynamic, getQr, QrNotFoundError } from "../src/qr.ts";
import { bulkDelete, bulkTag, bulkPause, bulkArchive } from "../src/bulk.ts";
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
  test("bulkDelete: dynamic active→archive, static→hard-delete", async () => {
    const cache = new SpyCache();
    const dyn = await createDynamic(db, cache, { workspaceId: wsA, name: "D", destination: "https://x.vn" });
    const stat = await createStatic(db, { workspaceId: wsA, name: "S", contentType: "text", content: { text: "x" } });
    const r = await bulkDelete(db, cache, wsA, [dyn.id, stat.id]);
    expect(r.affected).toBe(2);
    // dynamic vẫn còn (archived), static bị xóa
    expect((await getQr(db, wsA, dyn.id)).status).toBe("archived");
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
});
