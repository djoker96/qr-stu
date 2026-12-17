import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import { consumeMagicLink, requestMagicLink, verifyEmail, validateSession, type EmailSender, type RateStore } from "@qr/auth";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("Registration ownership tests require an isolated TEST_DATABASE_URL");
process.env.DATABASE_URL = url;
const sql = postgres(url, { max: 2, onnotice: () => {} });
const db = drizzle(sql, { schema });
await sql`select 1`;
const jar = new Map<string, string>();
mock.module("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => jar.has(name) ? { value: jar.get(name)! } : undefined,
    set: (name: string, value: string) => { jar.set(name, value); },
    delete: (name: string) => { jar.delete(name); },
  }),
}));
let verification: string;
let magic: string;
let delivered: () => void;
let delivery: Promise<void>;
const sender: EmailSender = {
  async sendVerification(_to, raw) { verification = raw; delivered(); await delivery; },
  async sendMagicLink(_to, raw) { magic = raw; },
  async sendPasswordReset() {},
  async sendWelcome() {},
};
const rateStore: RateStore = {
  incr: async () => 1, pexpire: async () => 1, pttl: async () => 60_000, del: async () => 1,
};
mock.module("@/lib/auth/deps", () => ({
  getCaptcha: () => ({ verify: async () => true }),
  getEmailSender: () => sender,
  getRateStore: () => rateStore,
  requestContext: () => ({ ipAddress: "127.0.0.1", userAgent: "ownership-regression" }),
  getAuthSecret: () => "synthetic-registration-secret-at-least-32-characters",
}));
const { POST: register } = await import("../app/api/auth/register/route.ts");
const ADDRESS = "registration-race@example.com";

function request() {
  return new Request("http://127.0.0.1:4000/api/auth/register", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: ADDRESS, password: "Preregistered-password1!", captchaToken: "synthetic", next: "/dashboard" }),
  });
}

beforeEach(async () => {
  await sql`TRUNCATE users RESTART IDENTITY CASCADE`;
  jar.clear(); verification = ""; magic = "";
  delivered = () => {};
  delivery = Promise.resolve();
});
afterAll(async () => { await sql.end(); });

describe("registration session ownership at issuance", () => {
  for (const proof of ["verification", "magic"] as const) {
    test(`registration waiting for email cannot issue a session after ${proof} ownership proof`, async () => {
      let resume!: () => void;
      const ready = new Promise<void>((resolve) => { delivered = resolve; });
      delivery = new Promise<void>((resolve) => { resume = resolve; });
      const pending = register(request());
      await ready;
      try {
        if (proof === "verification") expect((await verifyEmail(db, verification)).status).toBe("verified");
        else {
          await requestMagicLink(db, ADDRESS, { email: sender });
          expect((await consumeMagicLink(db, magic)).status).toBe("ok");
        }
      } finally { resume(); }
      const response = await pending;
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: true, next: "/login" });
      expect(jar.has("qr_session")).toBe(false);
      const [user] = await db.select().from(schema.users).where(eq(schema.users.email, ADDRESS));
      expect(user!.passwordHash).toBeNull();
      const sessions = await db.select().from(schema.userSessions);
      expect(sessions).toHaveLength(proof === "magic" ? 1 : 0);
    });
  }

  test("normal registration accepts a session which later ownership proof revokes", async () => {
    const response = await register(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, next: "/dashboard" });
    const raw = jar.get("qr_session")!;
    expect(await validateSession(db, raw)).not.toBeNull();
    expect((await verifyEmail(db, verification)).status).toBe("verified");
    expect(await validateSession(db, raw)).toBeNull();
  });
});
