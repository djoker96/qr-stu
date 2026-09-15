import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
process.env.PUBLIC_APP_URL = "https://app.example.test";
process.env.REDIRECT_BASE_URL = "https://go.example.test";
process.env.INTERNAL_SECRET = "qr-bulk-secret";

let sessionToken = "";
mock.module("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "qr_session" && sessionToken ? { value: sessionToken } : undefined,
  }),
}));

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
const { POST } = await import("../app/api/workspaces/[id]/qr/bulk-create/route.ts");
const { GET } = await import("../app/api/workspaces/[id]/qr/route.ts");

let workspaceId: string;

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE qr_destinations, qr_codes, folders, subscriptions, workspace_members, workspaces, user_sessions, users RESTART IDENTITY CASCADE`;
  const [user] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: "qr-bulk@x.vn" }).returning();
  const [workspace] = await db
    .insert(schema.workspaces)
    .values({ name: "QR Bulk", ownerId: user!.id })
    .returning();
  await db
    .insert(schema.workspaceMembers)
    .values({ workspaceId: workspace!.id, userId: user!.id, role: "owner" });
  sessionToken = (await createSession(db, user!.id)).token;
  workspaceId = workspace!.id;
  // Tạo hàng loạt chỉ có từ gói Pro.
  await db
    .insert(schema.subscriptions)
    .values({ workspaceId: workspace!.id, planTier: "pro", status: "active" });
});

afterAll(async () => {
  await sql.end();
});

function call(body: unknown) {
  return POST(
    new Request(`http://localhost/api/workspaces/${workspaceId}/qr/bulk-create`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: workspaceId }) },
  );
}

d("QR bulk-create HTTP API", () => {
  test("tạo nhiều URL cùng lúc, mỗi mã có slug riêng", async () => {
    const res = await call({
      rows: [
        { name: "Trang A", url: "https://example.com/a" },
        { url: "https://example.com/b" },
        { name: "Trang C", url: "https://example.com/c" },
      ],
      design: { version: 1, foreground: "#111111", background: "#ffffff" },
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      created: number;
      failed: number;
      results: Array<{ id?: string; slug?: string; qrData?: string }>;
    };
    expect(data.created).toBe(3);
    expect(data.failed).toBe(0);
    const slugs = data.results.map((r) => r.slug);
    expect(new Set(slugs).size).toBe(3);
    expect(data.results[0]!.qrData).toBe(`https://go.example.test/${data.results[0]!.slug}`);

    const list = (await (
      await GET(new Request(`http://localhost/api/workspaces/${workspaceId}/qr`), {
        params: Promise.resolve({ id: workspaceId }),
      })
    ).json()) as { items: unknown[] };
    expect(list.items).toHaveLength(3);
  });

  test("chặn cả batch khi vượt quota gói (Pro = 50 mã QR)", async () => {
    // Lấp sẵn 47 mã bằng insert trực tiếp, batch 5 dòng sẽ vượt 50.
    await db.insert(schema.qrCodes).values(
      Array.from({ length: 47 }, (_, i) => ({
        workspaceId,
        type: "dynamic" as const,
        status: "active" as const,
        name: `seed${i}`,
        slug: `seed-${i}`,
      })),
    );

    const res = await call({
      rows: Array.from({ length: 5 }, (_, i) => ({ url: `https://example.com/${i}` })),
    });
    expect(res.status).toBe(402);
    expect(await res.json()).toMatchObject({ error: "QuotaExceededError", limit: 50 });

    // Không tạo dở dang: vẫn đúng 47 mã.
    const rows = await db
      .select({ id: schema.qrCodes.id })
      .from(schema.qrCodes)
      .where(eq(schema.qrCodes.workspaceId, workspaceId));
    expect(rows).toHaveLength(47);
  });

  test("gói Free không dùng được Tạo hàng loạt → 402", async () => {
    await db
      .update(schema.subscriptions)
      .set({ planTier: "free" })
      .where(eq(schema.subscriptions.workspaceId, workspaceId));

    const res = await call({ rows: [{ url: "https://example.com/a" }] });
    expect(res.status).toBe(402);
    expect(await res.json()).toMatchObject({
      error: "plan_feature_required",
      feature: "bulk_create",
      requiredTier: "pro",
    });
  });

  test("một dòng lỗi không chặn các dòng còn lại", async () => {
    const res = await call({
      rows: [{ url: "https://example.com/ok1" }, { url: "" }, { url: "https://example.com/ok2" }],
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      created: number;
      failed: number;
      results: Array<{ id?: string; error?: string }>;
    };
    expect(data.created).toBe(2);
    expect(data.failed).toBe(1);
    expect(data.results.find((r) => r.error)).toBeTruthy();
  });

  test("từ chối chạy rỗng hoặc quá giới hạn", async () => {
    expect((await call({ rows: [] })).status).toBe(400);
    expect(
      (await call({ rows: Array.from({ length: 201 }, () => ({ url: "https://x.test" })) })).status,
    ).toBe(400);
  });
});
