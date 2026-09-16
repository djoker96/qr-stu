import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import {
  createWorkspace,
  renameWorkspace,
  setLogo,
  listForUser,
  getMembership,
  assertMember,
  deleteWorkspace,
  ensurePersonalWorkspace,
  NotMemberError,
  WorkspaceHasActiveSubError,
} from "../src/workspace.ts";
import { recordAudit, listAudit } from "../src/audit.ts";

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

let owner: string;
let other: string;
beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE audit_logs, workspace_invites, subscriptions, workspace_members, workspaces, users RESTART IDENTITY CASCADE`;
  const [u1] = await db.insert(schema.users).values({ email: `o${Date.now()}@x.vn` }).returning();
  const [u2] = await db.insert(schema.users).values({ email: `t${Date.now()}@x.vn` }).returning();
  owner = u1!.id;
  other = u2!.id;
});
afterAll(async () => {
  await sql.end();
});

d("workspace core + membership (Task 3)", () => {
  test("create → creator là owner; rename/logo", async () => {
    const ws = await createWorkspace(db, "Acme", owner);
    expect(await getMembership(db, ws.id, owner)).toBe("owner");
    await renameWorkspace(db, ws.id, "Acme 2");
    await setLogo(db, ws.id, "http://logo");
    const [row] = await db.select().from(schema.workspaces).where(eq(schema.workspaces.id, ws.id));
    expect(row!.name).toBe("Acme 2");
    expect(row!.logoUrl).toBe("http://logo");
  });

  test("getMembership null cho non-member; assertMember throw", async () => {
    const ws = await createWorkspace(db, "Acme", owner);
    expect(await getMembership(db, ws.id, other)).toBeNull();
    expect(assertMember(db, ws.id, other)).rejects.toThrow(NotMemberError);
    expect(await assertMember(db, ws.id, owner)).toBe("owner");
  });

  test("listForUser trả workspace + role", async () => {
    await createWorkspace(db, "W1", owner);
    await createWorkspace(db, "W2", owner);
    const list = await listForUser(db, owner);
    expect(list.length).toBe(2);
    expect(list.every((w) => w.role === "owner")).toBe(true);
  });

  test("personal workspace is created before email verification", async () => {
    await ensurePersonalWorkspace(db, other);
    const workspaces = await listForUser(db, other);
    expect(workspaces).toHaveLength(1);
    expect(workspaces[0]?.role).toBe("owner");
  });

  test("deleteWorkspace OK khi không có sub active", async () => {
    const ws = await createWorkspace(db, "W", owner);
    await deleteWorkspace(db, ws.id);
    expect(await getMembership(db, ws.id, owner)).toBeNull();
  });

  test("deleteWorkspace chặn khi sub active", async () => {
    const ws = await createWorkspace(db, "W", owner);
    await db.insert(schema.subscriptions).values({ workspaceId: ws.id, planTier: "pro", status: "active" });
    expect(deleteWorkspace(db, ws.id)).rejects.toThrow(WorkspaceHasActiveSubError);
  });
});

d("audit log (Task 4)", () => {
  test("record + list mới→cũ", async () => {
    const ws = await createWorkspace(db, "W", owner);
    await recordAudit(db, { workspaceId: ws.id, actorUserId: owner, action: "member:invite", metadata: { email: "x@x.vn" } });
    await recordAudit(db, { workspaceId: ws.id, actorUserId: owner, action: "workspace:rename" });
    const logs = await listAudit(db, ws.id);
    expect(logs.length).toBe(2);
    expect(logs[0]!.action).toBeDefined();
  });
});
