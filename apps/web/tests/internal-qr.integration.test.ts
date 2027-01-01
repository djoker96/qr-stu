import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";

process.env.INTERNAL_SECRET = "testsecret";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";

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

// import sau khi set env (getDb lazy)
const { GET, POST } = await import("../app/api/internal/qr/[slug]/route.ts");

let slug: string;

beforeAll(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE qr_scan_events, qr_destinations, qr_codes, workspaces, users RESTART IDENTITY CASCADE`;
  const [u] = await db.insert(schema.users).values({ email: `r${Date.now()}@x.vn` }).returning();
  const [ws] = await db.insert(schema.workspaces).values({ name: "WS", ownerId: u!.id }).returning();
  slug = `s${Date.now()}`;
  const [qr] = await db
    .insert(schema.qrCodes)
    .values({
      workspaceId: ws!.id,
      type: "dynamic",
      status: "active",
      name: "QR",
      slug,
      fallbackUrl: "https://fb.vn",
      startsAt: new Date("2026-01-01T00:00:00.000Z"),
      expiresAt: new Date("2030-12-31T00:00:00.000Z"),
      scanLimit: 5,
      passwordHash: "bede90386d450cea8b77b822f8887065e4e5abf132c2f9dccfcc7fbd4cba5e35",
      passwordSalt: "salt",
    })
    .returning();
  await db.insert(schema.qrDestinations).values({ qrId: qr!.id, url: "https://dest.vn", isCurrent: true });
  await db.insert(schema.qrRedirectRules).values([
    { qrId: qr!.id, destination: "https://mobile.example/", conditions: { devices: ["mobile"] }, priority: 2 },
    { qrId: qr!.id, destination: "https://disabled.example/", conditions: {}, priority: 0, isActive: false },
    { qrId: qr!.id, destination: "https://vi.example/", conditions: { languages: ["vi"] }, priority: 1 },
  ]);
  await db.insert(schema.qrScanEvents).values([
    { qrId: qr!.id, visitorHash: "visitor-1" },
    { qrId: qr!.id, visitorHash: "visitor-2" },
  ]);
});

afterAll(async () => {
  await sql.end();
});

const reqWith = (secret?: string) =>
  new Request("http://x/api/internal/qr/" + slug, {
    headers: secret ? { "x-internal-secret": secret } : {},
  });

d("origin warm API /api/internal/qr/[slug]", () => {
  test("secret hợp lệ + slug tồn tại -> destination + status + fallback", async () => {
    const res = await GET(reqWith("testsecret"), { params: Promise.resolve({ slug }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.destination).toBe("https://dest.vn");
    expect(body.status).toBe("active");
    expect(body.fallback).toBe("https://fb.vn");
    expect(body.startsAt).toBe("2026-01-01T00:00:00.000Z");
    expect(body.expiresAt).toBe("2030-12-31T00:00:00.000Z");
    expect(body.scanLimit).toBe(5);
    expect(body.scanCount).toBe(2);
    expect(body.passwordHash).toBe("bede90386d450cea8b77b822f8887065e4e5abf132c2f9dccfcc7fbd4cba5e35");
    expect(body.passwordSalt).toBe("salt");
  });

  test("thiếu/sai secret -> 401", async () => {
    expect((await GET(reqWith(), { params: Promise.resolve({ slug }) })).status).toBe(401);
    expect((await GET(reqWith("wrong"), { params: Promise.resolve({ slug }) })).status).toBe(401);
  });

  test("cache miss trả đúng các quy tắc đang bật theo thứ tự ưu tiên", async () => {
    const res = await GET(reqWith("testsecret"), { params: Promise.resolve({ slug }) });
    expect((await res.json()).rules).toEqual([
      { destination: "https://vi.example/", conditions: { languages: ["vi"] } },
      { destination: "https://mobile.example/", conditions: { devices: ["mobile"] } },
    ]);
  });

  test("slug không tồn tại -> 404", async () => {
    const res = await GET(reqWith("testsecret"), { params: Promise.resolve({ slug: "nope" }) });
    expect(res.status).toBe(404);
  });

  test("legacy password chỉ được nâng cấp qua internal secret sau khi xác minh đúng", async () => {
    const params = { params: Promise.resolve({ slug }) };
    const wrong = await POST(new Request("http://x/api/internal/qr/" + slug, {
      method: "POST",
      headers: { "content-type": "application/json", "x-internal-secret": "testsecret" },
      body: JSON.stringify({ password: "wrong" }),
    }), params);
    expect(wrong.status).toBe(401);

    const upgraded = await POST(new Request("http://x/api/internal/qr/" + slug, {
      method: "POST",
      headers: { "content-type": "application/json", "x-internal-secret": "testsecret" },
      body: JSON.stringify({ password: "secret" }),
    }), params);
    expect(upgraded.status).toBe(200);
    expect((await upgraded.json()).passwordHash).toStartWith("pbkdf2-sha256-v1$");
  });
});
