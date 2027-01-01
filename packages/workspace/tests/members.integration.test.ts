import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { and, eq } from "drizzle-orm";
import postgres from "postgres";
import { schema, type Db } from "@qr/db";
import { createWorkspace, getMembership } from "../src/workspace.ts";
import {
  inviteMember,
  acceptInvite,
  revokeInvite,
  changeRole,
  removeMember,
  transferOwner,
  SeatLimitError,
  LastOwnerError,
  PrivilegeError,
  INVITE_TTL_MS,
  type InviteEmailSender,
} from "../src/members.ts";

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

class SpyInviteEmail implements InviteEmailSender {
  sent: { to: string; raw: string }[] = [];
  async sendInvite(to: string, raw: string) {
    this.sent.push({ to, raw });
  }
}

let owner: string;
let bob: string;
let bobEmail: string;
let wsId: string;

// Ghế đọc từ PLANS theo tier của tài khoản chủ workspace (free=1, pro=5, premium=20).
// Bảng `plans` trong DB không còn reader nào nên không cần seed.
async function setTier(tier: "free" | "pro" | "premium") {
  await db.delete(schema.subscriptions).where(eq(schema.subscriptions.workspaceId, wsId));
  await db.insert(schema.subscriptions).values({ workspaceId: wsId, planTier: tier });
}

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE audit_logs, workspace_invites, subscriptions, plans, workspace_members, workspaces, users RESTART IDENTITY CASCADE`;
  const [u1] = await db.insert(schema.users).values({ email: "owner@x.vn", emailVerifiedAt: new Date() }).returning();
  bobEmail = "bob@x.vn";
  const [u2] = await db.insert(schema.users).values({ email: bobEmail, emailVerifiedAt: new Date() }).returning();
  owner = u1!.id;
  bob = u2!.id;
  const ws = await createWorkspace(db, "Acme", owner);
  wsId = ws.id;
  await setTier("pro"); // 5 ghế — rộng cho test cơ bản
});
afterAll(async () => {
  await sql.end();
});

d("invite + accept (Task 5)", () => {
  test("a pending invitation cannot add a seat after downgrade to Free", async () => {
    const email = new SpyInviteEmail();
    await inviteMember(db, wsId, owner, bobEmail, "editor", { email });
    await setTier("free");
    expect((await acceptInvite(db, email.sent[0]!.raw, bob, bobEmail)).status).toBe("seat_limit");
    await setTier("pro");
    expect((await acceptInvite(db, email.sent[0]!.raw, bob, bobEmail)).status).toBe("ok");
  });

  test("không cho user ngoài workspace tạo lời mời", async () => {
    const [outsider] = await db
      .insert(schema.users)
      .values({ email: "outsider@x.vn" })
      .returning();
    const email = new SpyInviteEmail();

    await expect(
      inviteMember(db, wsId, outsider!.id, "guest@x.vn", "editor", { email }),
    ).rejects.toThrow();
    expect(email.sent).toHaveLength(0);
  });

  test("admin không thể mời owner hoặc admin mới", async () => {
    await db.insert(schema.workspaceMembers).values({ workspaceId: wsId, userId: bob, role: "admin" });
    const email = new SpyInviteEmail();

    await expect(
      inviteMember(db, wsId, bob, "elevated@x.vn", "owner", { email }),
    ).rejects.toThrow(PrivilegeError);
    expect(email.sent).toHaveLength(0);
  });

  test("invite → accept → membership với role chỉ định", async () => {
    const email = new SpyInviteEmail();
    await inviteMember(db, wsId, owner, "Bob@X.vn", "editor", { email });
    expect(email.sent.length).toBe(1);
    const r = await acceptInvite(db, email.sent[0]!.raw, bob, bobEmail);
    expect(r.status).toBe("ok");
    expect(await getMembership(db, wsId, bob)).toBe("editor");
  });

  test("unverified user cannot consume an invitation", async () => {
    const email = new SpyInviteEmail();
    await inviteMember(db, wsId, owner, bobEmail, "editor", { email });
    await db.update(schema.users).set({ emailVerifiedAt: null }).where(eq(schema.users.id, bob));
    const raw = email.sent[0]!.raw;

    expect((await acceptInvite(db, raw, bob, bobEmail)).status).toBe("verification_required");
    await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, bob));
    expect((await acceptInvite(db, raw, bob, bobEmail)).status).toBe("ok");
  });

  test("token reuse → consumed; sai email → email_mismatch", async () => {
    const email = new SpyInviteEmail();
    await inviteMember(db, wsId, owner, bobEmail, "editor", { email });
    const raw = email.sent[0]!.raw;
    expect((await acceptInvite(db, raw, bob, "other@x.vn")).status).toBe("email_mismatch");
    expect((await acceptInvite(db, raw, bob, bobEmail)).status).toBe("ok");
    expect((await acceptInvite(db, raw, bob, bobEmail)).status).toBe("consumed");
  });

  test("invite hết hạn → expired", async () => {
    const email = new SpyInviteEmail();
    const past = new Date(Date.now() - INVITE_TTL_MS - 1000);
    await inviteMember(db, wsId, owner, bobEmail, "editor", { email, now: past });
    expect((await acceptInvite(db, email.sent[0]!.raw, bob, bobEmail)).status).toBe("expired");
  });

  test("seat-limit chặn invite khi đầy (Free = 1 ghế, owner đã chiếm)", async () => {
    await setTier("free");
    const email = new SpyInviteEmail();
    expect(inviteMember(db, wsId, owner, bobEmail, "editor", { email })).rejects.toThrow(SeatLimitError);
  });

  test("Premium = 20 ghế, không cần seed bảng plans", async () => {
    await setTier("premium");
    const email = new SpyInviteEmail();
    for (let i = 0; i < 19; i++) {
      await inviteMember(db, wsId, owner, `m${i}@x.vn`, "editor", { email });
    }
    // owner(1) + 19 pending = 20 = limit → lời mời thứ 20 bị chặn
    expect(inviteMember(db, wsId, owner, "over@x.vn", "editor", { email })).rejects.toThrow(SeatLimitError);
  });

  test("revokeInvite giải phóng ghế pending", async () => {
    const email = new SpyInviteEmail();
    // Pro = 5 ghế: owner(1) + 4 pending = 5 → lời mời tiếp theo bị chặn
    const { inviteId } = await inviteMember(db, wsId, owner, bobEmail, "editor", { email });
    for (const e of ["a@x.vn", "b@x.vn", "d@x.vn"]) {
      await inviteMember(db, wsId, owner, e, "editor", { email });
    }
    expect(inviteMember(db, wsId, owner, "c@x.vn", "editor", { email })).rejects.toThrow(SeatLimitError);
    await revokeInvite(db, inviteId);
    await expect(inviteMember(db, wsId, owner, "c@x.vn", "editor", { email })).resolves.toBeDefined();
  });
});

d("role / remove / transfer (Task 6)", () => {
  async function addBobAs(role: "admin" | "editor" | "analyst") {
    const email = new SpyInviteEmail();
    await inviteMember(db, wsId, owner, bobEmail, role, { email });
    await acceptInvite(db, email.sent.at(-1)!.raw, bob, bobEmail);
  }

  test("owner đổi role editor → analyst", async () => {
    await addBobAs("editor");
    await changeRole(db, wsId, owner, bob, "analyst");
    expect(await getMembership(db, wsId, bob)).toBe("analyst");
  });

  test("editor không có quyền member:role", async () => {
    await addBobAs("editor");
    expect(changeRole(db, wsId, bob, owner, "admin")).rejects.toThrow();
  });

  test("admin không thể gán role elevated (chỉ owner)", async () => {
    await addBobAs("admin");
    const [u3] = await db.insert(schema.users).values({ email: "carol@x.vn", emailVerifiedAt: new Date() }).returning();
    const em = new SpyInviteEmail();
    await inviteMember(db, wsId, owner, "carol@x.vn", "editor", { email: em });
    await acceptInvite(db, em.sent.at(-1)!.raw, u3!.id, "carol@x.vn");
    // bob(admin) cố nâng carol → admin: PrivilegeError
    expect(changeRole(db, wsId, bob, u3!.id, "admin")).rejects.toThrow(PrivilegeError);
  });

  test("không hạ owner cuối", async () => {
    expect(changeRole(db, wsId, owner, owner, "admin")).rejects.toThrow(LastOwnerError);
  });

  test("không xóa owner cuối", async () => {
    expect(removeMember(db, wsId, owner, owner)).rejects.toThrow(LastOwnerError);
  });

  test("removeMember xóa thành viên thường", async () => {
    await addBobAs("editor");
    await removeMember(db, wsId, owner, bob);
    expect(await getMembership(db, wsId, bob)).toBeNull();
  });

  test("admin cannot remove owners or admins; owner and lower-role removal still work", async () => {
    await addBobAs("admin");
    for (const role of ["owner", "admin", "editor", "analyst"] as const) {
      const [target] = await db.insert(schema.users).values({ email: `${role}@remove.test` }).returning();
      await db.insert(schema.workspaceMembers).values({ workspaceId: wsId, userId: target!.id, role });
      if (role === "owner" || role === "admin") {
        await expect(removeMember(db, wsId, bob, target!.id)).rejects.toThrow(PrivilegeError);
        expect(await getMembership(db, wsId, target!.id)).toBe(role);
        await removeMember(db, wsId, owner, target!.id);
      } else {
        await removeMember(db, wsId, bob, target!.id);
      }
      expect(await getMembership(db, wsId, target!.id)).toBeNull();
    }
  });

  for (const action of ["remove", "demote"] as const) {
    test(`admin cannot ${action} a member promoted by concurrent invite acceptance`, async () => {
      await addBobAs("admin");
      const [target] = await db.insert(schema.users).values({ email: "promoted@race.test", emailVerifiedAt: new Date() }).returning();
      await db.insert(schema.workspaceMembers).values({ workspaceId: wsId, userId: target!.id, role: "editor" });
      const email = new SpyInviteEmail();
      await inviteMember(db, wsId, owner, target!.email, "admin", { email });
      const raceSql = postgres(url, { max: 3, connection: { application_name: "membership-race-test" } });
      const raceDb = drizzle(raceSql, { schema });
      const promoted = Promise.withResolvers<void>();
      const release = Promise.withResolvers<void>();
      const promotion = raceDb.transaction(async (tx) => {
        await acceptInvite(tx as unknown as Db, email.sent[0]!.raw, target!.id, target!.email);
        promoted.resolve();
        await release.promise;
      });
      await promoted.promise;
      const change = action === "remove"
        ? removeMember(raceDb, wsId, bob, target!.id)
        : changeRole(raceDb, wsId, bob, target!.id, "analyst");
      const result = Promise.allSettled([change]);
      try {
        let locked = false;
        for (let attempt = 0; attempt < 100; attempt++) {
          const [state] = await raceSql`SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE application_name = 'membership-race-test' AND wait_event_type = 'Lock') AS locked`;
          if (state!.locked) { locked = true; break; }
          await Bun.sleep(10);
        }
        expect(locked).toBe(true);
      } finally {
        release.resolve();
        await promotion;
        const [outcome] = await result;
        await raceSql.end();
        expect(outcome).toMatchObject({ status: "rejected", reason: expect.any(PrivilegeError) });
      }
      expect(await getMembership(db, wsId, target!.id)).toBe("admin");
    });
  }

  test("transferOwner: owner cũ→admin, mới→owner", async () => {
    await addBobAs("admin");
    await transferOwner(db, wsId, owner, bob);
    expect(await getMembership(db, wsId, bob)).toBe("owner");
    expect(await getMembership(db, wsId, owner)).toBe("admin");
    const [ws] = await db.select().from(schema.workspaces).where(eq(schema.workspaces.id, wsId));
    expect(ws!.ownerId).toBe(bob);
  });
});
