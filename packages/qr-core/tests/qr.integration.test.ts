import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, and } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import {
  createStatic,
  createDynamic,
  getQr,
  listQr,
  updateQr,
  duplicateQr,
  QuotaExceededError,
  ContentTypeNotAvailableError,
  QrNotFoundError,
} from "../src/qr.ts";
import { updateDestination, setStatus } from "../src/destination.ts";
import { bulkPause, bulkArchive } from "../src/bulk.ts";
import { refreshQrCache, type CacheSync, type CachedQrPayload } from "../src/cache.ts";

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
  puts: { slug: string; qr: CachedQrPayload }[] = [];
  invalidations: string[] = [];
  async put(slug: string, qr: CachedQrPayload) {
    this.puts.push({ slug, qr });
  }
  async invalidate(slug: string) {
    this.invalidations.push(slug);
  }
}

let wsA: string;
let wsB: string;
let owner: string;

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE qr_scan_events, qr_destinations, qr_codes, subscriptions, workspace_members, workspaces, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ email: "o@x.vn" }).returning();
  owner = u!.id;
  const [a] = await db.insert(schema.workspaces).values({ name: "A", ownerId: owner }).returning();
  const [b] = await db.insert(schema.workspaces).values({ name: "B", ownerId: owner }).returning();
  wsA = a!.id;
  wsB = b!.id;
  // wsA = free (limit 3 dynamic), wsB = pro
  await db.insert(schema.subscriptions).values({ workspaceId: wsA, planTier: "free", status: "active" });
  await db.insert(schema.subscriptions).values({ workspaceId: wsB, planTier: "pro", status: "active" });
});
afterAll(async () => {
  await sql.end();
});

d("qr core create/get/list/update/duplicate (Task 6)", () => {
  test("Pro trial expiry preserves the 50 live codes but prevents static copies and restores", async () => {
    await db.delete(schema.subscriptions).where(eq(schema.subscriptions.workspaceId, wsB));
    await db.update(schema.users).set({
      proTrialStartedAt: new Date(Date.now() - 10000), proTrialEndsAt: new Date(Date.now() + 60000),
    }).where(eq(schema.users.id, owner));
    const cache = new SpyCache();
    const input = { workspaceId: wsA, name: "one", contentType: "url", content: { url: "https://example.org" } };
    const copy = await createStatic(db, input);
    await setStatus(db, cache, wsA, copy.id, "archived");
    const live = await createDynamic(db, cache, { workspaceId: wsB, name: "live", destination: input.content.url });
    await db.insert(schema.qrCodes).values(Array.from({ length: 49 }, () => ({
      ...input, type: "static" as const, status: "active" as const,
    })));
    await expect(createStatic(db, input)).rejects.toThrow(QuotaExceededError);
    await db.update(schema.users).set({ proTrialEndsAt: new Date(Date.now() - 1000) }).where(eq(schema.users.id, owner));
    expect((await getQr(db, wsB, live.id)).status).toBe("active");
    expect(cache.puts[0]?.qr.destination).toBe(input.content.url);
    await expect(duplicateQr(db, cache, wsA, copy.id)).rejects.toThrow(QuotaExceededError);
    await expect(setStatus(db, cache, wsA, copy.id, "active")).rejects.toThrow(QuotaExceededError);
    expect((await getQr(db, wsA, copy.id)).status).toBe("archived");
    expect(await db.select().from(schema.qrCodes)).toHaveLength(51);
  });

  test("createStatic encode + draft, no slug", async () => {
    const qr = await createStatic(db, { workspaceId: wsA, name: "WiFi nhà", contentType: "wifi", content: { ssid: "Net", auth: "WPA", password: "p" } });
    expect(qr.type).toBe("static");
    expect(qr.status).toBe("draft");
    expect(qr.slug).toBeNull();
  });

  test("createStatic nội dung sai → throw", async () => {
    expect(createStatic(db, { workspaceId: wsA, name: "x", contentType: "url", content: { url: "bad" } })).rejects.toThrow();
  });

  test("createDynamic → slug + destination + KV put + active", async () => {
    const cache = new SpyCache();
    const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "Promo", destination: "https://x.vn/p" });
    expect(qr.type).toBe("dynamic");
    expect(qr.status).toBe("active");
    expect(qr.slug).toBeTruthy();
    expect(cache.puts.length).toBe(1);
    expect(cache.puts[0]!.qr.destination).toBe("https://x.vn/p");
    const [dest] = await db.select().from(schema.qrDestinations).where(eq(schema.qrDestinations.qrId, qr.id));
    expect(dest!.isCurrent).toBe(true);
  });

  test("tạo các đích theo thứ tự trong cùng giao dịch và lần ghi KV đầu tiên", async () => {
    const cache = new SpyCache();
    const rules = [
      { conditions: { countries: ["VN"] }, destination: "https://example.com/vn" },
      { conditions: { languages: ["vi"] }, destination: "https://example.com/vi" },
    ];
    const input = { workspaceId: wsA, name: "Website", destination: "https://example.com", rules };
    cache.put = async () => { throw new Error("cache offline"); };
    await expect(createDynamic(db, cache, input)).rejects.toThrow("cache offline");
    expect(await db.select().from(schema.qrCodes)).toHaveLength(0);
    expect(await db.select().from(schema.qrRedirectRules)).toHaveLength(0);

    const live = new SpyCache();
    const qr = await createDynamic(db, live, input);
    expect(live.puts).toHaveLength(1);
    expect(live.puts[0]!.qr.rules).toEqual(rules);
    const rows = await db.select().from(schema.qrRedirectRules).orderBy(schema.qrRedirectRules.priority);
    expect(rows).toHaveLength(2);
    rows.forEach((row, priority) => expect(row).toMatchObject({ ...rules[priority], qrId: qr.id, priority, isActive: true }));
  });

  test("không lưu trạng thái bảo vệ sai lệch nếu ghi KV thất bại khi sửa", async () => {
    const cache = new SpyCache();
    const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "Offer", destination: "https://example.com" });
    cache.put = async () => { throw new Error("cache offline"); };
    await expect(updateQr(db, cache, wsA, qr.id, {
      password: "test-only", startsAt: new Date("2099-01-01T00:00Z"),
    })).rejects.toThrow("cache offline");
    const saved = await getQr(db, wsA, qr.id);
    expect(saved.passwordHash).toBeNull();
    expect(saved.startsAt).toBeNull();
  });

  // Hạn mức tính theo tài khoản: wsA (free) + wsB (pro) cùng một owner → cả hai hưởng pro.
  test("quota theo tài khoản: workspace free vẫn tạo được QR động vì tài khoản có gói pro", async () => {
    const cache = new SpyCache();
    await expect(
      createDynamic(db, cache, { workspaceId: wsA, name: "D1", destination: "https://x.vn" }),
    ).resolves.toBeDefined();
  });

  test("quota theo tài khoản: QR của mọi workspace cùng chủ cộng dồn vào một hạn mức", async () => {
    const cache = new SpyCache();
    // Pro = 50 QR tổng. Tạo 25 ở wsA + 25 ở wsB rồi cái thứ 51 bị chặn.
    for (let i = 0; i < 25; i++) {
      await createDynamic(db, cache, { workspaceId: wsA, name: `A${i}`, destination: "https://x.vn" });
      await createDynamic(db, cache, { workspaceId: wsB, name: `B${i}`, destination: "https://x.vn" });
    }
    expect(
      createDynamic(db, cache, { workspaceId: wsB, name: "over", destination: "https://x.vn" }),
    ).rejects.toThrow(QuotaExceededError);
  });

  // Hạn mức không phân biệt tĩnh/động: Free = 3 QR bất kỳ loại (docs/04_decisions §1).
  test("tài khoản Free: 3 QR bất kỳ loại (tĩnh lẫn động), cái thứ 4 bị chặn", async () => {
    const [u] = await db.insert(schema.users).values({ email: "free@x.vn" }).returning();
    const [ws] = await db.insert(schema.workspaces).values({ name: "F", ownerId: u!.id }).returning();
    await db.insert(schema.subscriptions).values({ workspaceId: ws!.id, planTier: "free", status: "active" });
    const wsF = ws!.id;
    const cache = new SpyCache();

    // 2 động + 1 tĩnh = 3 → đủ hạn mức, không cái nào bị chặn.
    await createDynamic(db, cache, { workspaceId: wsF, name: "D1", destination: "https://x.vn" });
    await createDynamic(db, cache, { workspaceId: wsF, name: "D2", destination: "https://x.vn" });
    await createStatic(db, { workspaceId: wsF, name: "S1", contentType: "url", content: { url: "https://x.vn" } });

    expect(
      createStatic(db, { workspaceId: wsF, name: "S2", contentType: "url", content: { url: "https://x.vn" } }),
    ).rejects.toThrow(QuotaExceededError);
    expect(
      createDynamic(db, cache, { workspaceId: wsF, name: "D3", destination: "https://x.vn" }),
    ).rejects.toThrow(QuotaExceededError);
  });

  test("tài khoản Free: loại QR ngoài url/pdf/links bị chặn", async () => {
    const [u] = await db.insert(schema.users).values({ email: "free2@x.vn" }).returning();
    const [ws] = await db.insert(schema.workspaces).values({ name: "F2", ownerId: u!.id }).returning();
    await db.insert(schema.subscriptions).values({ workspaceId: ws!.id, planTier: "free", status: "active" });

    expect(
      createStatic(db, { workspaceId: ws!.id, name: "V", contentType: "vcard", content: { firstName: "A" } }),
    ).rejects.toThrow(ContentTypeNotAvailableError);
  });

  test("password dynamic → lưu hash, không plaintext", async () => {
    const cache = new SpyCache();
    const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "P", destination: "https://x.vn", password: "secret" });
    expect(qr.passwordHash).toBeTruthy();
    expect(qr.passwordHash).not.toContain("secret");
    expect(qr.passwordSalt).toBeTruthy();
  });

  test("listQr filter type + search + paginate", async () => {
    const cache = new SpyCache();
    await createStatic(db, { workspaceId: wsA, name: "Alpha static", contentType: "text", content: { text: "x" } });
    await createDynamic(db, cache, { workspaceId: wsA, name: "Beta dynamic", destination: "https://x.vn" });
    const dyn = await listQr(db, wsA, { type: "dynamic" });
    expect(dyn.total).toBe(1);
    const search = await listQr(db, wsA, { search: "Alpha" });
    expect(search.total).toBe(1);
  });

  test("listQr trả đúng lượt quét và chỉ đếm sự kiện trong khoảng ngày", async () => {
    const cache = new SpyCache();
    const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "Tracked", destination: "https://x.vn" });
    await db.insert(schema.qrScanEvents).values([
      { qrId: qr.id, scannedAt: new Date("2026-07-10T12:00:00Z") },
      { qrId: qr.id, scannedAt: new Date("2026-07-11T12:00:00Z") },
      { qrId: qr.id, scannedAt: new Date("2026-07-12T12:00:00Z") },
    ]);

    const all = await listQr(db, wsA);
    expect(all.items[0]!.scanCount).toBe(3);

    const ranged = await listQr(db, wsA, {
      dateFrom: new Date("2026-07-11T00:00:00Z"),
      dateTo: new Date("2026-07-12T00:00:00Z"),
    });
    expect(ranged.total).toBe(1);
    expect(ranged.items[0]!.scanCount).toBe(1);
  });

  test("listQr ẩn QR lưu trữ mặc định và cho phép lọc archived", async () => {
    const cache = new SpyCache();
    const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "Archived", destination: "https://x.vn" });
    await setStatus(db, cache, wsA, qr.id, "archived");

    expect((await listQr(db, wsA)).total).toBe(0);
    expect((await listQr(db, wsA, { status: "archived" })).total).toBe(1);
  });

  test("cross-workspace: getQr wsB không thấy QR của wsA", async () => {
    const qr = await createStatic(db, { workspaceId: wsA, name: "x", contentType: "text", content: { text: "x" } });
    expect(getQr(db, wsB, qr.id)).rejects.toThrow(QrNotFoundError);
  });

  test("updateQr đổi field bảo vệ và đồng bộ payload edge", async () => {
    const cache = new SpyCache();
    const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "P", destination: "https://x.vn", password: "s" });
    await db.insert(schema.qrScanEvents).values([
      { qrId: qr.id, visitorHash: "real-1", isBot: false },
      { qrId: qr.id, visitorHash: "real-2", isBot: false },
      { qrId: qr.id, visitorHash: "bot", isBot: true },
    ]);
    await updateQr(db, cache, wsA, qr.id, {
      name: "Đổi tên",
      tags: ["sale"],
      password: null,
      scanLimit: 5,
      expiresAt: new Date("2030-12-31T00:00:00.000Z"),
    });
    const updated = await getQr(db, wsA, qr.id);
    expect(updated.name).toBe("Đổi tên");
    expect(updated.tags).toEqual(["sale"]);
    expect(updated.passwordHash).toBeNull();
    expect(cache.puts.at(-1)!.qr.passwordHash).toBeUndefined();
    expect(cache.puts.at(-1)!.qr.scanLimit).toBe(5);
    expect(cache.puts.at(-1)!.qr.scanCount).toBe(2);
    expect(cache.puts.at(-1)!.qr.expiresAt).toBe("2030-12-31T00:00:00.000Z");
  });

  test("duplicate dynamic → QR mới slug khác, KV put", async () => {
    const cache = new SpyCache();
    const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "Orig", destination: "https://x.vn/o" });
    const dup = await duplicateQr(db, cache, wsA, qr.id);
    expect(dup.id).not.toBe(qr.id);
    expect(dup.slug).not.toBe(qr.slug);
    expect(dup.name).toContain("copy");
  });
});

d("destination + setStatus (Task 7)", () => {
  test("updateDestination giữ history + KV put link mới", async () => {
    const cache = new SpyCache();
    const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "P", destination: "https://old.vn" });
    await updateDestination(db, cache, wsA, qr.id, "https://new.vn");
    const dests = await db.select().from(schema.qrDestinations).where(eq(schema.qrDestinations.qrId, qr.id));
    expect(dests.length).toBe(2);
    expect(dests.filter((x) => x.isCurrent).length).toBe(1);
    expect(cache.puts.at(-1)!.qr.destination).toBe("https://new.vn");
  });

  test("setStatus pause/archive → cập nhật status + KV", async () => {
    const cache = new SpyCache();
    const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "P", destination: "https://x.vn" });
    await setStatus(db, cache, wsA, qr.id, "paused");
    expect((await getQr(db, wsA, qr.id)).status).toBe("paused");
    await setStatus(db, cache, wsA, qr.id, "archived");
    const archived = await getQr(db, wsA, qr.id);
    expect(archived.status).toBe("archived");
    expect(archived.archivedAt).not.toBeNull();
    expect(cache.puts.at(-1)!.qr.status).toBe("archived");
  });

  test("setStatus taken_down → ghi trạng thái chặn vào KV", async () => {
    const cache = new SpyCache();
    const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "Moderated", destination: "https://x.vn" });

    await setStatus(db, cache, wsA, qr.id, "taken_down");

    expect((await getQr(db, wsA, qr.id)).status).toBe("taken_down");
    expect(cache.puts.at(-1)).toMatchObject({ slug: qr.slug, qr: { status: "taken_down" } });
  });

  test("taken-down QR cannot resume through a direct or intermediate bulk status", async () => {
    const cache = new SpyCache();
    const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "Moderated", destination: "https://x.vn" });
    await setStatus(db, cache, wsA, qr.id, "taken_down");
    const writes = cache.puts.length;
    for (const status of ["active", "draft", "paused", "expired", "archived"] as const) {
      await expect(setStatus(db, cache, wsA, qr.id, status)).rejects.toThrow("QrTakenDownError");
    }
    await expect(bulkPause(db, cache, wsA, [qr.id])).rejects.toThrow("QrTakenDownError");
    await expect(bulkArchive(db, cache, wsA, [qr.id])).rejects.toThrow("QrTakenDownError");
    expect((await getQr(db, wsA, qr.id)).status).toBe("taken_down");
    expect(cache.puts).toHaveLength(writes);
  });

  for (const writer of ["destination", "profile", "rules"] as const) {
    test(`moderation serializes with an in-flight ${writer} cache publication`, async () => {
      const raceSql = postgres(url, { max: 3, connection: { application_name: `moderation-${writer}-test` } });
      const raceDb = drizzle(raceSql, { schema });
      const cache = new SpyCache();
      const qr = await createDynamic(db, cache, { workspaceId: wsA, name: "Race", destination: "https://x.vn" });
      const entered = Promise.withResolvers<void>();
      const release = Promise.withResolvers<void>();
      const blockedCache: CacheSync = {
        invalidate: (slug) => cache.invalidate(slug),
        put: async (slug, payload) => {
          if (payload.status === "active") { entered.resolve(); await release.promise; }
          await cache.put(slug, payload);
        },
      };
      const edit = writer === "destination"
        ? updateDestination(raceDb, blockedCache, wsA, qr.id, "https://new.vn")
        : writer === "profile"
          ? updateQr(raceDb, blockedCache, wsA, qr.id, { name: "Updated" })
          : refreshQrCache(raceDb, blockedCache, wsA, qr.id);
      await entered.promise;
      let moderated = false;
      const moderation = setStatus(raceDb, blockedCache, wsA, qr.id, "taken_down").then(() => { moderated = true; });
      try {
        let locked = false;
        for (let attempt = 0; attempt < 100 && !moderated; attempt++) {
          const [state] = await raceSql`SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE application_name = ${`moderation-${writer}-test`} AND wait_event_type = 'Lock') AS locked`;
          if (state!.locked) { locked = true; break; }
          await Bun.sleep(10);
        }
        expect(locked).toBe(true);
      } finally {
        release.resolve();
        await Promise.all([edit, moderation]);
        await raceSql.end();
      }
      expect((await getQr(db, wsA, qr.id)).status).toBe("taken_down");
      expect(cache.puts.at(-1)!.qr.status).toBe("taken_down");
    });
  }

  test("archive giải phóng quota (free lại tạo được)", async () => {
    const cache = new SpyCache();
    const qrs = [];
    for (let i = 0; i < 3; i++) qrs.push(await createDynamic(db, cache, { workspaceId: wsA, name: `D${i}`, destination: "https://x.vn" }));
    await setStatus(db, cache, wsA, qrs[0]!.id, "archived");
    await expect(createDynamic(db, cache, { workspaceId: wsA, name: "D4", destination: "https://x.vn" })).resolves.toBeDefined();
  });
});
