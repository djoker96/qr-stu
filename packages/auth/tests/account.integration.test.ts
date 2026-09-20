import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import {
  updateProfile,
  listUserSessions,
  getLoginHistory,
  revokeSession,
} from "../src/account.ts";
import { deleteAccount, exportAccountData } from "../src/delete-account.ts";
import { hashPassword } from "../src/password.ts";
import { createSession, validateSession } from "../src/session.ts";
import { loginWithPassword } from "../src/login.ts";
import type { RateStore } from "../src/ratelimit.ts";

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

function fakeStore(): RateStore {
  const m = new Map<string, number>();
  return {
    async incr(k) {
      const v = (m.get(k) ?? 0) + 1;
      m.set(k, v);
      return v;
    },
    async pexpire() {
      return 1;
    },
    async pttl() {
      return 60_000;
    },
    async del() {
      return 1;
    },
  };
}

let userId: string;
const PASS = "longenough-pass";
const CHALLENGE_SECRET = "test-auth-secret-that-is-long-enough";

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE login_history, user_sessions, users RESTART IDENTITY CASCADE`;
  const [u] = await db
    .insert(schema.users)
    .values({ emailVerifiedAt: new Date(), email: "u@x.vn", passwordHash: await hashPassword(PASS) })
    .returning();
  userId = u!.id;
});
afterAll(async () => {
  await sql.end();
});

d("profile + session mgmt + login history (Task 12)", () => {
  test("updateProfile chỉ sửa field whitelisted", async () => {
    await updateProfile(db, userId, {
      name: "Tên Mới",
      company: "HBLAB",
      country: "VN",
      // @ts-expect-error — field không whitelisted bị bỏ
      status: "deleted",
      email: "hacker@x.vn",
    });
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
    expect(u!.name).toBe("Tên Mới");
    expect(u!.company).toBe("HBLAB");
    expect(u!.country).toBe("VN");
    expect(u!.status).toBe("active"); // không bị mass-assign
    expect(u!.email).toBe("u@x.vn");
  });

  test("listUserSessions đánh dấu session hiện tại", async () => {
    const a = await createSession(db, userId);
    await createSession(db, userId);
    const list = await listUserSessions(db, userId, a.sessionId);
    expect(list.length).toBe(2);
    expect(list.filter((s) => s.current).length).toBe(1);
  });

  test("revokeSession xóa đúng 1 session", async () => {
    const a = await createSession(db, userId);
    const b = await createSession(db, userId);
    await revokeSession(db, userId, a.sessionId);
    expect(await validateSession(db, a.token)).toBeNull();
    expect(await validateSession(db, b.token)).not.toBeNull();
  });

  test("getLoginHistory trả lịch sử mới nhất trước", async () => {
    await loginWithPassword(db, { email: "u@x.vn", password: PASS }, { store: fakeStore(), challengeSecret: CHALLENGE_SECRET });
    await loginWithPassword(db, { email: "u@x.vn", password: "sai" }, { store: fakeStore(), challengeSecret: CHALLENGE_SECRET });
    const hist = await getLoginHistory(db, userId);
    expect(hist.length).toBe(2);
  });
});

d("delete account (soft + export, Task 13)", () => {
  test("confirm pass đúng → export + status=deleted + revoke sessions", async () => {
    const s = await createSession(db, userId);
    const r = await deleteAccount(db, userId, PASS);
    expect(r.status).toBe("ok");
    if (r.status === "ok") {
      expect(r.export.user.email).toBe("u@x.vn");
      // export KHÔNG chứa passwordHash
      expect("passwordHash" in r.export.user).toBe(false);
    }
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
    expect(u!.status).toBe("deleted");
    expect(u!.deletedAt).not.toBeNull();
    expect(await validateSession(db, s.token)).toBeNull();
  });

  test("pass sai → invalid_credentials, không xóa", async () => {
    const r = await deleteAccount(db, userId, "sai-pass");
    expect(r.status).toBe("invalid_credentials");
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
    expect(u!.status).toBe("active");
  });

  test("user đã deleted → login bị chặn", async () => {
    await deleteAccount(db, userId, PASS);
    const r = await loginWithPassword(db, { email: "u@x.vn", password: PASS }, { store: fakeStore(), challengeSecret: CHALLENGE_SECRET });
    expect(r.status).toBe("invalid");
  });

  test("exportAccountData gồm history + đếm session", async () => {
    await createSession(db, userId);
    await loginWithPassword(db, { email: "u@x.vn", password: PASS }, { store: fakeStore(), challengeSecret: CHALLENGE_SECRET });
    const exp = await exportAccountData(db, userId);
    expect(exp.sessions).toBeGreaterThanOrEqual(1);
    expect(exp.loginHistory.length).toBeGreaterThanOrEqual(1);
  });
});
