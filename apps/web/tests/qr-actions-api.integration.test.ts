import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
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
const { DELETE } = await import("../app/api/workspaces/[id]/qr/[qrId]/route.ts");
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
