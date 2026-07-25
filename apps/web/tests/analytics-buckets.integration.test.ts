// Bucket ngày/tuần/tháng của trang Phân tích phải khớp nhau và khớp stats.
// Test tự tạo workspace riêng và chỉ xoá dữ liệu của chính nó — KHÔNG truncate DB.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";

process.env.DATABASE_URL ??= "postgres://qr:qr@localhost:5432/qr_saas";

const sql = postgres(process.env.DATABASE_URL, { max: 1 });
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
const { getWorkspaceAnalytics } = await import("../lib/analytics.ts");

// Thứ Bảy — chính là trường hợp làm lộ bug tuần (date_trunc('week') trả về thứ Hai).
const NOW = new Date("2026-07-25T10:00:00.000Z");
const DAY = 86400_000;

let userId: string;
let workspaceId: string;
let qrId: string;

function daysBefore(n: number, hour = 8) {
  const t = new Date(Date.UTC(2026, 6, 25, hour, 0, 0) - n * DAY);
  return t;
}

d("analytics buckets", () => {
  beforeAll(async () => {
    const [user] = await db.insert(schema.users)
      .values({ email: `analytics-buckets-${Date.now()}@x.vn` }).returning();
    userId = user!.id;
    const [ws] = await db.insert(schema.workspaces)
      .values({ name: "Analytics Buckets", ownerId: userId }).returning();
    workspaceId = ws!.id;
    await db.insert(schema.workspaceMembers)
      .values({ workspaceId, userId, role: "owner" });
    const [qr] = await db.insert(schema.qrCodes).values({
      workspaceId, type: "dynamic", status: "active", name: "Bucket QR",
      contentType: "url", content: { url: "https://x.vn" },
      slug: `bucket-${Date.now()}`, tags: [], design: {},
    }).returning();
    qrId = qr!.id;

    await db.insert(schema.qrScanEvents).values([
      // hôm nay — trước đây rơi ngoài 30 cột của chart
      { qrId, visitorHash: "v-today-1", isBot: false, scannedAt: daysBefore(0) },
      { qrId, visitorHash: "v-today-2", isBot: false, scannedAt: daysBefore(0, 9) },
      // thứ Hai đầu tuần này (2026-07-20) — cùng tuần với hôm nay
      { qrId, visitorHash: "v-mon", isBot: false, scannedAt: daysBefore(5) },
      // trong 30 ngày
      { qrId, visitorHash: "v-d10", isBot: false, scannedAt: daysBefore(10) },
      // 200 ngày trước — ngoài cửa sổ 90 ngày cũ, vẫn phải nằm trong 12 tháng
      { qrId, visitorHash: "v-old", isBot: false, scannedAt: daysBefore(200) },
      // bot không được tính
      { qrId, visitorHash: "v-bot", isBot: true, scannedAt: daysBefore(0, 10) },
    ]);
  });

  afterAll(async () => {
    if (!HAS_DB) return;
    await sql`delete from qr_scan_events where qr_id = ${qrId}`;
    await sql`delete from qr_codes where id = ${qrId}`;
    await sql`delete from workspace_members where workspace_id = ${workspaceId}`;
    await sql`delete from workspaces where id = ${workspaceId}`;
    await sql`delete from users where id = ${userId}`;
    await sql.end();
  });

  test("ngày: 30 cột kết thúc hôm nay, tổng cột == stats.last30", async () => {
    const a = await getWorkspaceAnalytics(workspaceId, [qrId], NOW);
    expect(a.daily).toHaveLength(30);
    expect(a.daily[29]!.label).toBe("25/7");
    expect(a.daily[0]!.label).toBe("26/6");

    // hôm nay 2 lượt (bot bị loại) và phải nằm ở CỘT CUỐI
    expect(a.daily[29]!.total).toBe(2);
    expect(a.stats.today).toBe(2);

    const sum = a.daily.reduce((s, x) => s + x.total, 0);
    expect(sum).toBe(a.stats.last30);
    expect(sum).toBe(4); // today×2 + mon + d10; v-old ngoài 30 ngày
  });

  test("tuần: 12 cột mốc thứ Hai, tuần hiện tại gom đúng lượt quét", async () => {
    const a = await getWorkspaceAnalytics(workspaceId, [qrId], NOW);
    expect(a.weekly).toHaveLength(12);
    // tuần chứa 2026-07-25 bắt đầu thứ Hai 2026-07-20
    expect(a.weekly[11]!.label).toBe("20/7–26/7");
    // 2 lượt hôm nay + 1 lượt thứ Hai đều thuộc tuần cuối
    expect(a.weekly[11]!.total).toBe(3);
    expect(a.weekly.some((w) => w.total > 0 && w !== a.weekly[11])).toBe(true);
  });

  test("tháng: 12 cột, đếm được dữ liệu cũ hơn 90 ngày", async () => {
    const a = await getWorkspaceAnalytics(workspaceId, [qrId], NOW);
    expect(a.monthly).toHaveLength(12);
    expect(a.monthly[11]!.label).toBe("T7/2026");
    expect(a.monthly[0]!.label).toBe("T8/2025");

    // 200 ngày trước 2026-07-25 = 2026-01-06 -> cột T1/2026 phải có 1
    const jan = a.monthly.find((m) => m.label === "T1/2026");
    expect(jan?.total).toBe(1);

    const sum = a.monthly.reduce((s, x) => s + x.total, 0);
    expect(sum).toBe(5); // toàn bộ scan không phải bot
    expect(sum).toBe(a.stats.totalScans);
  });
});
