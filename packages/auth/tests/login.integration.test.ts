import { test, expect, describe, beforeEach, afterAll } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import {
  loginWithPassword,
  complete2faLogin,
  LOGIN_MAX_ATTEMPTS,
} from "../src/login.ts";
import { hashPassword } from "../src/password.ts";
import { validateSession } from "../src/session.ts";
import { setupTotp, confirmTotp, generateTOTP } from "../src/totp.ts";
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

// Fake Redis đơn giản (no TTL gc cần cho test này).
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
  await sql`TRUNCATE login_history, two_factor_secrets, user_sessions, users RESTART IDENTITY CASCADE`;
  const [u] = await db
    .insert(schema.users)
    .values({ emailVerifiedAt: new Date(), email: "u@x.vn", passwordHash: await hashPassword(PASS) })
    .returning();
  userId = u!.id;
});
afterAll(async () => {
  await sql.end();
});

d("login (password) + 2FA gate", () => {
  test("correct password → session + history success", async () => {
    const r = await loginWithPassword(db, { email: "u@x.vn", password: PASS }, { store: fakeStore(), challengeSecret: CHALLENGE_SECRET });
    expect(r.status).toBe("ok");
    if (r.status === "ok") {
      expect(await validateSession(db, r.session.token)).not.toBeNull();
    }
    const hist = await db.select().from(schema.loginHistory).where(eq(schema.loginHistory.userId, userId));
    expect(hist.some((h) => h.success)).toBe(true);
  });

  test("correct password lets an unverified active user sign in", async () => {
    await db.update(schema.users).set({ emailVerifiedAt: null }).where(eq(schema.users.id, userId));
    const result = await loginWithPassword(
      db,
      { email: "u@x.vn", password: PASS },
      { store: fakeStore(), challengeSecret: CHALLENGE_SECRET },
    );
    expect(result.status).toBe("ok");
  });

  test("unverified user cannot enable 2FA", async () => {
    await db.update(schema.users).set({ emailVerifiedAt: null }).where(eq(schema.users.id, userId));
    await expect(setupTotp(db, userId, "u@x.vn")).rejects.toThrow("verification_required");
  });

  test("wrong password → invalid + history failure", async () => {
    const r = await loginWithPassword(db, { email: "u@x.vn", password: "nope" }, { store: fakeStore(), challengeSecret: CHALLENGE_SECRET });
    expect(r.status).toBe("invalid");
    const hist = await db.select().from(schema.loginHistory);
    expect(hist.some((h) => !h.success)).toBe(true);
  });

  test("unknown email → invalid (uniform, no history leak)", async () => {
    const r = await loginWithPassword(db, { email: "ghost@x.vn", password: "whatever" }, { store: fakeStore(), challengeSecret: CHALLENGE_SECRET });
    expect(r.status).toBe("invalid");
  });

  test("rate limit after max attempts", async () => {
    const store = fakeStore();
    let last;
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS + 1; i++) {
      last = await loginWithPassword(db, { email: "u@x.vn", password: "bad" }, { store, challengeSecret: CHALLENGE_SECRET });
    }
    expect(last!.status).toBe("rate_limited");
  });

  test("2FA enabled → needs_2fa, no session until code", async () => {
    const now = new Date(1_700_000_000_000);
    const s = await setupTotp(db, userId, "u@x.vn");
    await confirmTotp(db, userId, generateTOTP(s.secret, now), now);

    const store = fakeStore();
    const r = await loginWithPassword(db, { email: "u@x.vn", password: PASS }, { store, now, challengeSecret: CHALLENGE_SECRET });
    expect(r.status).toBe("needs_2fa");

    if (r.status !== "needs_2fa") throw new Error("expected 2FA challenge");
    const r2 = await complete2faLogin(
      db,
      r.challenge,
      generateTOTP(s.secret, now),
      {},
      { now, store, challengeSecret: CHALLENGE_SECRET },
    );
    expect(r2.status).toBe("ok");
    if (r2.status === "ok") expect(await validateSession(db, r2.session.token, now)).not.toBeNull();
  });

  test("dashboard challenge cannot mint a manager session", async () => {
    const now = new Date(1_700_000_000_000);
    const setup = await setupTotp(db, userId, "u@x.vn");
    await confirmTotp(db, userId, generateTOTP(setup.secret, now), now);
    await db.update(schema.users).set({ isAdmin: true }).where(eq(schema.users.id, userId));
    const store = fakeStore();
    const login = await loginWithPassword(db, { email: "u@x.vn", password: PASS }, { now, store, challengeSecret: CHALLENGE_SECRET });
    if (login.status !== "needs_2fa") throw new Error("expected 2FA challenge");
    const result = await complete2faLogin(db, login.challenge, generateTOTP(setup.secret, now), { ctx: { scope: "manager" } }, { now, store, challengeSecret: CHALLENGE_SECRET });
    expect(result.status).toBe("invalid");
    expect(await db.select().from(schema.userSessions)).toHaveLength(0);
  });

  test("2FA không cấp session từ userId nếu thiếu challenge first-factor đã ký", async () => {
    const now = new Date(1_700_000_000_000);
    const s = await setupTotp(db, userId, "u@x.vn");
    await confirmTotp(db, userId, generateTOTP(s.secret, now), now);

    const r = await complete2faLogin(
      db,
      userId,
      generateTOTP(s.secret, now),
      {},
      { now, store: fakeStore(), challengeSecret: CHALLENGE_SECRET },
    );

    expect(r.status).toBe("invalid");
  });

  test("2FA challenge chỉ cấp được một session", async () => {
    const now = new Date(1_700_000_000_000);
    const s = await setupTotp(db, userId, "u@x.vn");
    await confirmTotp(db, userId, generateTOTP(s.secret, now), now);
    const store = fakeStore();
    const login = await loginWithPassword(
      db,
      { email: "u@x.vn", password: PASS },
      { store, now, challengeSecret: CHALLENGE_SECRET },
    );
    if (login.status !== "needs_2fa") throw new Error("expected 2FA challenge");

    const first = await complete2faLogin(
      db,
      login.challenge,
      generateTOTP(s.secret, now),
      {},
      { now, store, challengeSecret: CHALLENGE_SECRET },
    );
    const replay = await complete2faLogin(
      db,
      login.challenge,
      generateTOTP(s.secret, now),
      {},
      { now, store, challengeSecret: CHALLENGE_SECRET },
    );

    expect(first.status).toBe("ok");
    expect(replay.status).toBe("invalid");
  });

  test("2FA wrong code → invalid", async () => {
    const now = new Date(1_700_000_000_000);
    const s = await setupTotp(db, userId, "u@x.vn");
    await confirmTotp(db, userId, generateTOTP(s.secret, now), now);
    const store = fakeStore();
    const login = await loginWithPassword(
      db,
      { email: "u@x.vn", password: PASS },
      { store, now, challengeSecret: CHALLENGE_SECRET },
    );
    if (login.status !== "needs_2fa") throw new Error("expected 2FA challenge");
    const r = await complete2faLogin(
      db,
      login.challenge,
      "000000",
      {},
      { now, store, challengeSecret: CHALLENGE_SECRET },
    );
    expect(r.status).toBe("invalid");
  });

  test("2FA brute-force rate-limited per user", async () => {
    const now = new Date(1_700_000_000_000);
    const s = await setupTotp(db, userId, "u@x.vn");
    await confirmTotp(db, userId, generateTOTP(s.secret, now), now);
    const store = fakeStore();
    const login = await loginWithPassword(
      db,
      { email: "u@x.vn", password: PASS },
      { store, now, challengeSecret: CHALLENGE_SECRET },
    );
    if (login.status !== "needs_2fa") throw new Error("expected 2FA challenge");
    let last;
    for (let i = 0; i < 6; i++) {
      last = await complete2faLogin(
        db,
        login.challenge,
        "000000",
        {},
        { now, store, challengeSecret: CHALLENGE_SECRET },
      );
    }
    expect(last!.status).toBe("rate_limited");
  });

  test("login IP rate limit blocks flood from one IP", async () => {
    const store = fakeStore();
    let last;
    // 31 lần với email khác nhau cùng 1 IP → vượt LOGIN_IP_MAX_ATTEMPTS (30)
    for (let i = 0; i < 31; i++) {
      last = await loginWithPassword(
        db,
        { email: `who${i}@x.vn`, password: "bad", ctx: { ipAddress: "1.2.3.4" } },
        { store, challengeSecret: CHALLENGE_SECRET },
      );
    }
    expect(last!.status).toBe("rate_limited");
  });
});
