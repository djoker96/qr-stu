import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { createSession } from "@qr/auth";
import { PATCH as patchUser } from "../app/api/admin/users/[id]/route.ts";
import { PATCH as patchBilling } from "../app/api/admin/workspaces/[id]/billing/route.ts";

const url = process.env.TEST_DATABASE_URL ?? "";
process.env.DATABASE_URL = url;
const sql = postgres(url, { max: 1 });
const db = drizzle(sql, { schema });

async function reachable() {
  try { await sql`select 1`; return true; } catch { return false; }
}
const HAS_DB = await reachable();
const d = HAS_DB ? describe : describe.skip;

let adminUserId: string;
let regularUserId: string;
let adminToken: string;
let regularToken: string;
let workspaceId: string;

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE user_sessions, workspace_members, workspaces, subscriptions, users RESTART IDENTITY CASCADE`;

  const [admin] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: "admin@x.vn", isAdmin: true }).returning();
  adminUserId = admin!.id;
  adminToken = (await createSession(db, adminUserId)).token;

  const [reg] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: "user@x.vn" }).returning();
  regularUserId = reg!.id;
  regularToken = (await createSession(db, regularUserId)).token;

  const [ws] = await db.insert(schema.workspaces).values({ name: "WS", ownerId: regularUserId }).returning();
  workspaceId = ws!.id;
  await db.insert(schema.subscriptions).values({ workspaceId, planTier: "free", status: "active" });
});

afterAll(async () => { await sql.end(); });

function makeReq(body: unknown, token?: string): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers["cookie"] = `qr_session=${token}`;
  return new Request("http://localhost", {
    method: "PATCH",
    headers,
    body: JSON.stringify(body),
  });
}

d("PATCH /api/admin/users/[id]", () => {
  test("admin can suspend a user", async () => {
    const res = await patchUser(
      makeReq({ action: "suspend" }, adminToken),
      { params: Promise.resolve({ id: regularUserId }) },
    );
    expect(res.status).toBe(200);
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, regularUserId));
    expect(u!.status).toBe("suspended");
  });

  test("admin can activate a suspended user", async () => {
    await db.update(schema.users).set({ status: "suspended" }).where(eq(schema.users.id, regularUserId));
    const res = await patchUser(
      makeReq({ action: "activate" }, adminToken),
      { params: Promise.resolve({ id: regularUserId }) },
    );
    expect(res.status).toBe(200);
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, regularUserId));
    expect(u!.status).toBe("active");
  });

  test("admin can toggleAdmin on a user", async () => {
    const res = await patchUser(
      makeReq({ action: "toggleAdmin" }, adminToken),
      { params: Promise.resolve({ id: regularUserId }) },
    );
    expect(res.status).toBe(200);
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, regularUserId));
    expect(u!.isAdmin).toBe(true);
  });

  test("non-admin gets 403", async () => {
    const res = await patchUser(
      makeReq({ action: "suspend" }, regularToken),
      { params: Promise.resolve({ id: adminUserId }) },
    );
    expect(res.status).toBe(403);
  });

  test("unverified admin gets verification_required", async () => {
    await db
      .update(schema.users)
      .set({ emailVerifiedAt: null })
      .where(eq(schema.users.id, adminUserId));

    const res = await patchUser(
      makeReq({ action: "suspend" }, adminToken),
      { params: Promise.resolve({ id: regularUserId }) },
    );

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "verification_required" });
  });

  test("unauthenticated gets 401", async () => {
    const res = await patchUser(
      makeReq({ action: "suspend" }),
      { params: Promise.resolve({ id: regularUserId }) },
    );
    expect(res.status).toBe(401);
  });

  test("unknown action gets 400", async () => {
    const res = await patchUser(
      makeReq({ action: "nuke" }, adminToken),
      { params: Promise.resolve({ id: regularUserId }) },
    );
    expect(res.status).toBe(400);
  });

  test("admin cannot suspend self", async () => {
    const res = await patchUser(
      makeReq({ action: "suspend" }, adminToken),
      { params: Promise.resolve({ id: adminUserId }) },
    );
    expect(res.status).toBe(400);
  });
});

d("PATCH /api/admin/workspaces/[id]/billing", () => {
  test("admin can override plan tier", async () => {
    const res = await patchBilling(
      makeReq({ planTier: "pro" }, adminToken),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    expect(res.status).toBe(200);
    const [sub] = await db.select().from(schema.subscriptions).where(
      eq(schema.subscriptions.workspaceId, workspaceId)
    );
    expect(sub!.planTier).toBe("pro");
  });

  test("invalid tier gets 400", async () => {
    const res = await patchBilling(
      makeReq({ planTier: "diamond" }, adminToken),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    expect(res.status).toBe(400);
  });

  test("non-admin gets 403", async () => {
    const res = await patchBilling(
      makeReq({ planTier: "pro" }, regularToken),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    expect(res.status).toBe(403);
  });
});
