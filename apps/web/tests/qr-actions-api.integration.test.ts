import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { and, eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { createSession } from "@qr/auth";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";

let sessionToken = "";
mock.module("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => name === "qr_session" && sessionToken
      ? { value: sessionToken }
      : undefined,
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
const { PUT } = await import("../app/api/workspaces/[id]/qr/[qrId]/destination/route.ts");
const { DELETE, PATCH } = await import("../app/api/workspaces/[id]/qr/[qrId]/route.ts");
const { POST: POST_RULE } = await import("../app/api/workspaces/[id]/qr/[qrId]/rules/route.ts");

let workspaceId: string;
let qrId: string;

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE qr_destinations, qr_codes, workspace_members, workspaces, user_sessions, users RESTART IDENTITY CASCADE`;

  const [user] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: "qr-api@x.vn" }).returning();
  const [workspace] = await db.insert(schema.workspaces).values({ name: "QR API", ownerId: user!.id }).returning();
  await db.insert(schema.workspaceMembers).values({
    workspaceId: workspace!.id,
    userId: user!.id,
    role: "owner",
  });
  const [qr] = await db.insert(schema.qrCodes).values({
    workspaceId: workspace!.id,
    type: "dynamic",
    status: "active",
    name: "QR public API",
    slug: `qr-api-${Date.now()}`,
    contentType: "url",
    content: { url: "https://example.com/original" },
  }).returning();
  await db.insert(schema.qrDestinations).values({
    qrId: qr!.id,
    url: "https://example.com/original",
    isCurrent: true,
  });

  sessionToken = (await createSession(db, user!.id)).token;
  workspaceId = workspace!.id;
  qrId = qr!.id;
});

afterAll(async () => {
  await sql.end();
});

d("QR destination HTTP API", () => {
  test("từ chối URL không dùng giao thức HTTP(S)", async () => {
    const request = new Request(`http://localhost/api/workspaces/${workspaceId}/qr/${qrId}/destination`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: "javascript:alert(1)" }),
    });

    const response = await PUT(request, {
      params: Promise.resolve({ id: workspaceId, qrId }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "ContentValidationError" });
  });
});

d("QR item HTTP API", () => {
  test("trả 404 khi xoá QR không tồn tại trong workspace", async () => {
    const missingQrId = "00000000-0000-4000-8000-000000000000";
    const response = await DELETE(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr/${missingQrId}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: workspaceId, qrId: missingQrId }) },
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "QrNotFoundError" });
  });

  test("cập nhật nội dung Menu nhưng giữ nguyên slug và destination", async () => {
    const [menuQr] = await db.insert(schema.qrCodes).values({
      workspaceId,
      type: "dynamic",
      status: "active",
      name: "Menu demo",
      slug: `menu-${Date.now()}`,
      contentType: "menu",
      content: { restaurantName: "Cũ", sections: [{ name: "Món", items: [{ name: "Cũ" }] }] },
    }).returning();
    const destination = `https://qr-stu.com/p/${menuQr!.id}`;
    await db.insert(schema.qrDestinations).values({ qrId: menuQr!.id, url: destination, isCurrent: true });
    const originalSlug = menuQr!.slug;
    const content = {
      restaurantName: "Bếp Demo",
      description: "Menu đã cập nhật",
      sections: [{ name: "Món chính", description: "", items: [{ name: "Cơm rau", translatedName: "", description: "", price: "75.000đ", allergens: [] }] }],
      openingHours: [{ day: "monday", from: "09:00", to: "18:00", closed: false }],
      contacts: { phone: "", email: "", website: "https://example.com" },
      socials: [],
    };

    const response = await PATCH(new Request(`http://localhost/api/workspaces/${workspaceId}/qr/${menuQr!.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content }),
    }), { params: Promise.resolve({ id: workspaceId, qrId: menuQr!.id }) });

    expect(response.status).toBe(200);
    const [updated] = await db.select().from(schema.qrCodes).where(eq(schema.qrCodes.id, menuQr!.id));
    const [current] = await db.select().from(schema.qrDestinations).where(and(eq(schema.qrDestinations.qrId, menuQr!.id), eq(schema.qrDestinations.isCurrent, true)));
    expect(updated?.slug).toBe(originalSlug);
    expect(updated?.content).toEqual(content);
    expect(current?.url).toBe(destination);
  });

  test("từ chối file Menu thuộc workspace khác", async () => {
    const [otherUser] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: `menu-file-${Date.now()}@x.vn` }).returning();
    const [otherWorkspace] = await db.insert(schema.workspaces).values({ name: "Other menu files", ownerId: otherUser!.id }).returning();
    const [foreignFile] = await db.insert(schema.files).values({ workspaceId: otherWorkspace!.id, originalName: "logo.png", mimeType: "image/png", sizeBytes: 3, storageKey: "foreign/logo.png" }).returning();
    const [menuQr] = await db.insert(schema.qrCodes).values({
      workspaceId, type: "dynamic", status: "active", name: "Menu guarded", slug: `menu-guarded-${Date.now()}`,
      contentType: "menu", content: { restaurantName: "Cũ", sections: [{ name: "Món", items: [{ name: "Cũ" }] }] },
    }).returning();
    await db.insert(schema.qrDestinations).values({ qrId: menuQr!.id, url: `https://qr-stu.com/p/${menuQr!.id}`, isCurrent: true });

    const response = await PATCH(new Request(`http://localhost/api/workspaces/${workspaceId}/qr/${menuQr!.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: { restaurantName: "Tấn công", logoFileId: foreignFile!.id, sections: [{ name: "Món", items: [{ name: "Món" }] }] } }),
    }), { params: Promise.resolve({ id: workspaceId, qrId: menuQr!.id }) });

    expect(response.status).toBe(400);
    const [unchanged] = await db.select().from(schema.qrCodes).where(eq(schema.qrCodes.id, menuQr!.id));
    expect(unchanged?.content).toEqual({ restaurantName: "Cũ", sections: [{ name: "Món", items: [{ name: "Cũ" }] }] });
  });
});

d("QR redirect rules HTTP API", () => {
  test("không cho workspace A tạo rule trên QR của workspace B", async () => {
    const [otherUser] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: "other-qr-api@x.vn" }).returning();
    const [otherWorkspace] = await db.insert(schema.workspaces).values({
      name: "Other QR API",
      ownerId: otherUser!.id,
    }).returning();
    await db.insert(schema.workspaceMembers).values({
      workspaceId: otherWorkspace!.id,
      userId: otherUser!.id,
      role: "owner",
    });
    const [otherQr] = await db.insert(schema.qrCodes).values({
      workspaceId: otherWorkspace!.id,
      type: "dynamic",
      status: "active",
      name: "Victim QR",
      slug: `victim-qr-${Date.now()}`,
      contentType: "url",
      content: { url: "https://victim.example.com" },
    }).returning();

    const response = await POST_RULE(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr/${otherQr!.id}/rules`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          conditions: { countries: ["VN"] },
          destination: "https://attacker.example.com",
        }),
      }),
      { params: Promise.resolve({ id: workspaceId, qrId: otherQr!.id }) },
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "RuleNotFoundError" });

    const rules = await db
      .select()
      .from(schema.qrRedirectRules)
      .where(eq(schema.qrRedirectRules.qrId, otherQr!.id));
    expect(rules).toHaveLength(0);
  });
});
