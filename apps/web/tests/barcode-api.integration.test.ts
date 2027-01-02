import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import type { MemberRole } from "@qr/workspace";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";

let sessionToken = "";
mock.module("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => name === "qr_session" && sessionToken ? { value: sessionToken } : undefined }),
}));

const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
const db = drizzle(sql, { schema });
const HAS_DB = await sql`select 1`.then(() => true, () => false);
const d = HAS_DB ? describe : describe.skip;

const collection = await import("../app/api/workspaces/[id]/barcodes/route.ts");
const item = await import("../app/api/workspaces/[id]/barcodes/[barcodeId]/route.ts");
const { createBarcode, listBarcodes, BarcodeLimitError } = await import("@qr/qr-core");

const valid = { name: "  Trà sen 200g ", format: "ean-13", value: "400-6381 333931", addon: "05", margin: 14 };
let workspaceId = "";
let otherWorkspaceId = "";
let tokens: Record<string, string> = {};

function call(method: "GET" | "POST" | "PATCH" | "DELETE", { id = workspaceId, barcodeId, body, query = "" }: { id?: string; barcodeId?: string; body?: unknown; query?: string } = {}) {
  const request = new Request(`https://app.example.test/api/workspaces/${id}/barcodes${query}`, {
    method, ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) }),
  });
  if (barcodeId) return item[method as "GET" | "PATCH" | "DELETE"](request, { params: Promise.resolve({ id, barcodeId }) });
  return collection[method as "GET" | "POST"](request, { params: Promise.resolve({ id }) });
}
const create = async (body: unknown = valid) => (await (await call("POST", { body })).json()).barcode as { id: string } & Record<string, unknown>;

d("barcode API", () => {
  beforeEach(async () => {
    await sql`TRUNCATE barcodes, workspace_members, workspaces, user_sessions, users RESTART IDENTITY CASCADE`;
    tokens = {};
    const addUser = async (key: string) => {
      const [user] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: `${key}@x.vn` }).returning();
      tokens[key] = (await createSession(db, user!.id)).token;
      return user!.id;
    };
    const owner = await addUser("owner");
    const stranger = await addUser("stranger");
    const [workspace] = await db.insert(schema.workspaces).values({ name: "A", ownerId: owner }).returning();
    const [other] = await db.insert(schema.workspaces).values({ name: "B", ownerId: stranger }).returning();
    workspaceId = workspace!.id;
    otherWorkspaceId = other!.id;
    const members: [string, MemberRole][] = [[owner, "owner"]];
    for (const role of ["admin", "editor", "analyst", "billing"] as const) members.push([await addUser(role), role]);
    await db.insert(schema.workspaceMembers).values([
      ...members.map(([userId, role]) => ({ workspaceId, userId, role })),
      { workspaceId: otherWorkspaceId, userId: stranger, role: "owner" as const },
    ]);
    sessionToken = tokens.owner!;
  });
  afterAll(async () => { await sql.end(); });

  test("saves normalized data and returns it", async () => {
    const response = await call("POST", { body: valid });
    expect(response.status).toBe(201);
    const { barcode } = await response.json();
    expect(barcode).toMatchObject({
      name: "Trà sen 200g", format: "ean-13", value: "4006381333931", addon: "05",
      design: { foreground: "#000000", background: "#ffffff", margin: 14, showText: true },
    });
    const loaded = await (await call("GET", { barcodeId: barcode.id })).json();
    expect(loaded.barcode).toEqual(barcode);
  });

  test("does not use up the QR quota", async () => {
    for (let index = 0; index < 5; index++) expect((await call("POST", { body: valid })).status).toBe(201);
    expect(await db.select().from(schema.qrCodes)).toHaveLength(0);
  });

  test("explains why data was rejected and stores nothing", async () => {
    const wrong = await call("POST", { body: { ...valid, value: "4006381333932" } });
    expect(wrong.status).toBe(400);
    expect(await wrong.json()).toMatchObject({ error: "invalid_barcode", issue: { code: "check_digit", suggestion: "4006381333931" } });
    // Đúng cú pháp nhưng bộ mã hoá GS1 từ chối: AI 0199 không tồn tại.
    expect(await (await call("POST", { body: { ...valid, format: "gs1-128", value: "(0199)1" } })).json()).toMatchObject({ error: "invalid_barcode", issue: { code: "rejected" } });
    for (const body of [{ ...valid, name: " " }, { ...valid, name: "x".repeat(121) }, { ...valid, format: "qr" }, { ...valid, foreground: "url(x)" }, "{", "null", "[]"]) {
      const response = await call("POST", { body });
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect((await response.json()).error).toBe("invalid_input");
    }
    expect((await listBarcodes(db, workspaceId)).total).toBe(0);
  });

  test("updates and deletes a saved barcode", async () => {
    const { id } = await create();
    const updated = await call("PATCH", { barcodeId: id, body: { name: "Thùng", format: "itf-14", value: "15400141288763" } });
    expect(updated.status).toBe(200);
    expect((await updated.json()).barcode).toMatchObject({ id, name: "Thùng", format: "itf-14", addon: null });
    expect((await call("DELETE", { barcodeId: id })).status).toBe(200);
    expect((await call("GET", { barcodeId: id })).status).toBe(404);
    expect((await call("DELETE", { barcodeId: id })).status).toBe(404);
    expect((await call("GET", { barcodeId: "not-a-uuid" })).status).toBe(404);
  });

  test("searches names and values literally and filters by type", async () => {
    await create();
    await create({ name: "100% cotton", format: "code-128", value: "SKU_1" });
    await create({ name: "Khác", format: "code-128", value: "SKUX1" });
    const search = async (query: string) => ((await (await call("GET", { query })).json()).items as { name: string }[]).map(({ name }) => name);
    expect(await search("?search=sen")).toEqual(["Trà sen 200g"]);
    expect(await search("?search=6381333")).toEqual(["Trà sen 200g"]);
    expect(await search("?search=%25")).toEqual(["100% cotton"]);
    expect(await search("?search=SKU_1")).toEqual(["100% cotton"]);
    expect(await search("?format=code-128")).toEqual(["Khác", "100% cotton"]);
    expect(await search("?format=nope")).toHaveLength(3);
  });

  test("enforces workspace membership and role on every action", async () => {
    const { id } = await create();
    const patch = { name: "Đổi", format: "code-128", value: "A" };
    const statuses = async (key: string) => {
      sessionToken = tokens[key] ?? "";
      return [
        (await call("GET")).status, (await call("GET", { barcodeId: id })).status,
        (await call("POST", { body: valid })).status, (await call("PATCH", { barcodeId: id, body: patch })).status,
      ];
    };
    for (const role of ["owner", "admin", "editor"]) expect(await statuses(role), role).toEqual([200, 200, 201, 200]);
    expect(await statuses("analyst")).toEqual([200, 200, 403, 403]);
    expect((await call("DELETE", { barcodeId: id })).status).toBe(403);
    expect(await statuses("billing")).toEqual([403, 403, 403, 403]);
    expect(await statuses("stranger")).toEqual([403, 403, 403, 403]);
    expect(await statuses("nobody")).toEqual([401, 401, 401, 401]);
  });

  test("never reaches a barcode through another workspace", async () => {
    const { id } = await create();
    sessionToken = tokens.stranger!;
    const scope = { id: otherWorkspaceId, barcodeId: id };
    expect((await call("GET", scope)).status).toBe(404);
    expect((await call("PATCH", { ...scope, body: valid })).status).toBe(404);
    expect((await call("DELETE", scope)).status).toBe(404);
    expect((await listBarcodes(db, workspaceId)).total).toBe(1);
    expect((await listBarcodes(db, otherWorkspaceId)).total).toBe(0);
  });

  test("stops at the workspace limit, also for simultaneous requests", async () => {
    const pool = postgres(process.env.DATABASE_URL!, { max: 6 });
    try {
      const parallel = drizzle(pool, { schema });
      const input = { name: "A", format: "code-128", value: "A", addon: null, design: {} };
      const results = await Promise.allSettled(Array.from({ length: 6 }, () => createBarcode(parallel, workspaceId, input, 3)));
      expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(3);
      for (const result of results) if (result.status === "rejected") expect(result.reason).toBeInstanceOf(BarcodeLimitError);
    } finally { await pool.end(); }
    await sql`INSERT INTO barcodes (workspace_id, name, format, value) SELECT ${workspaceId}::uuid, 'x', 'code-128', 'A' FROM generate_series(1, 997)`;
    const full = await call("POST", { body: valid });
    expect(full.status).toBe(402);
    expect(await full.json()).toMatchObject({ error: "quota_exceeded", resource: "barcode", limit: 1000 });
  });

  test("is removed together with its workspace", async () => {
    await create();
    await sql`DELETE FROM workspaces WHERE id = ${workspaceId}`;
    expect(await db.select().from(schema.barcodes)).toHaveLength(0);
  });
});
