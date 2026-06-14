import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { and, eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { updateQrDestination, QrNotFoundError, type CacheSync, type CachedQrPayload } from "../lib/qr-destination.ts";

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

let qrId: string;
let slug: string;

// Fake cache sync ghi nhận put/invalidate.
class FakeCache implements CacheSync {
  puts: Array<{ slug: string; qr: CachedQrPayload }> = [];
  invalidated: string[] = [];
  async put(s: string, qr: CachedQrPayload) {
    this.puts.push({ slug: s, qr });
  }
  async invalidate(s: string) {
    this.invalidated.push(s);
  }
}

beforeAll(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE qr_scan_events, qr_destinations, qr_codes, workspaces, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ email: `qd${Date.now()}@x.vn` }).returning();
  const [ws] = await db.insert(schema.workspaces).values({ name: "WS", ownerId: u!.id }).returning();
  slug = `qd${Date.now()}`;
  const [qr] = await db.insert(schema.qrCodes).values({ workspaceId: ws!.id, type: "dynamic", status: "active", name: "QR", slug }).returning();
  qrId = qr!.id;
  await db.insert(schema.qrDestinations).values({ qrId, url: "https://old.vn", isCurrent: true });
});

afterAll(async () => {
  await sql.end();
});

async function currentUrl(): Promise<string | undefined> {
  const c = await db.query.qrDestinations.findFirst({
    where: and(eq(schema.qrDestinations.qrId, qrId), eq(schema.qrDestinations.isCurrent, true)),
  });
  return c?.url;
}

d("updateQrDestination + cache sync (Task 7, real Postgres)", () => {
  test("đổi destination -> current mới + KV ghi đè link mới", async () => {
    const cache = new FakeCache();
    await updateQrDestination(db, cache, qrId, "https://new.vn");

    expect(await currentUrl()).toBe("https://new.vn");
    // history giữ: phải có 2 dòng destination
    const all = await db.select().from(schema.qrDestinations).where(eq(schema.qrDestinations.qrId, qrId));
    expect(all.length).toBe(2);
    const currents = all.filter((r) => r.isCurrent);
    expect(currents.length).toBe(1); // chỉ 1 current

    // KV sync mang link mới
    expect(cache.puts).toHaveLength(1);
    expect(cache.puts[0]!.slug).toBe(slug);
    expect(cache.puts[0]!.qr.destination).toBe("https://new.vn");
  });

  test("QR không tồn tại -> QrNotFoundError", async () => {
    const cache = new FakeCache();
    await expect(updateQrDestination(db, cache, "00000000-0000-0000-0000-000000000000", "x")).rejects.toBeInstanceOf(QrNotFoundError);
  });
});
