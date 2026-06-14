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

const url = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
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
  };
}

let userId: string;
const PASS = "longenough-pass";

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE login_history, two_factor_secrets, user_sessions, users RESTART IDENTITY CASCADE`;
  const [u] = await db
    .insert(schema.users)
    .values({ email: "u@x.vn", passwordHash: await hashPassword(PASS) })
    .returning();
  userId = u!.id;
});
afterAll(async () => {
  await sql.end();
});

d("login (password) + 2FA gate", () => {
  test("correct password → session + history success", async () => {
    const r = await loginWithPassword(db, { email: "u@x.vn", password: PASS }, { store: fakeStore() });
    expect(r.status).toBe("ok");
    if (r.status === "ok") {
      expect(await validateSession(db, r.session.token)).not.toBeNull();
    }
    const hist = await db.select().from(schema.loginHistory).where(eq(schema.loginHistory.userId, userId));
    expect(hist.some((h) => h.success)).toBe(true);
  });

  test("wrong password → invalid + history failure", async () => {
    const r = await loginWithPassword(db, { email: "u@x.vn", password: "nope" }, { store: fakeStore() });
    expect(r.status).toBe("invalid");
    const hist = await db.select().from(schema.loginHistory);
    expect(hist.some((h) => !h.success)).toBe(true);
  });

  test("unknown email → invalid (uniform, no history leak)", async () => {
    const r = await loginWithPassword(db, { email: "ghost@x.vn", password: "whatever" }, { store: fakeStore() });
    expect(r.status).toBe("invalid");
  });

  test("rate limit after max attempts", async () => {
    const store = fakeStore();
    let last;
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS + 1; i++) {
      last = await loginWithPassword(db, { email: "u@x.vn", password: "bad" }, { store });
    }
    expect(last!.status).toBe("rate_limited");
  });

  test("2FA enabled → needs_2fa, no session until code", async () => {
    const now = new Date(1_700_000_000_000);
    const s = await setupTotp(db, userId, "u@x.vn");
    await confirmTotp(db, userId, generateTOTP(s.secret, now), now);

    const r = await loginWithPassword(db, { email: "u@x.vn", password: PASS }, { store: fakeStore(), now });
    expect(r.status).toBe("needs_2fa");

    const r2 = await complete2faLogin(db, userId, generateTOTP(s.secret, now), {}, { now });
    expect(r2.status).toBe("ok");
    if (r2.status === "ok") expect(await validateSession(db, r2.session.token, now)).not.toBeNull();
  });

  test("2FA wrong code → invalid", async () => {
    const now = new Date(1_700_000_000_000);
    const s = await setupTotp(db, userId, "u@x.vn");
    await confirmTotp(db, userId, generateTOTP(s.secret, now), now);
    const r = await complete2faLogin(db, userId, "000000", {}, { now });
    expect(r.status).toBe("invalid");
  });
});
