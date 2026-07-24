import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import { createWorkspace } from "@qr/workspace";
import { requireMembership, MembershipError } from "../lib/workspace-guard.ts";

const url = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
process.env.DATABASE_URL = url;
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

// requireMembership dùng getDb() nội bộ → set DATABASE_URL khớp.
let owner: string;
let outsider: string;
let wsA: string;
let wsB: string;

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE workspace_members, workspaces, users RESTART IDENTITY CASCADE`;
  const [u1] = await db.insert(schema.users).values({ email: "o@x.vn" }).returning();
  const [u2] = await db.insert(schema.users).values({ email: "out@x.vn" }).returning();
  owner = u1!.id;
  outsider = u2!.id;
  wsA = (await createWorkspace(db, "A", owner)).id;
  wsB = (await createWorkspace(db, "B", outsider)).id;
});
afterAll(async () => {
  await sql.end();
});

d("workspace-guard requireMembership (IDOR-safe)", () => {
  test("owner có quyền trên workspace mình", async () => {
    expect(await requireMembership(owner, wsA, "qr:write")).toBe("owner");
  });

  test("cross-tenant: owner A truy cập workspace B → not_member (403)", async () => {
    try {
      await requireMembership(owner, wsB, "qr:read");
      throw new Error("should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(MembershipError);
      expect((e as MembershipError).reason).toBe("not_member");
    }
  });

  test("member nhưng thiếu quyền → forbidden", async () => {
    // thêm outsider vào A với role analyst
    await db.insert(schema.workspaceMembers).values({ workspaceId: wsA, userId: outsider, role: "analyst" });
    try {
      await requireMembership(outsider, wsA, "qr:write");
      throw new Error("should have thrown");
    } catch (e) {
      expect((e as MembershipError).reason).toBe("forbidden");
    }
    // nhưng đọc thì được
    expect(await requireMembership(outsider, wsA, "qr:read")).toBe("analyst");
  });
});
