import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { createSession } from "@qr/auth";
import { getTrialStats } from "../lib/admin-data";
import { sendTrialNotices } from "../lib/pro-trial";

const url = process.env.TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const sql = postgres(url || "postgres://unused@127.0.0.1:1/unused", { max: 5 });
const db = drizzle(sql, { schema });
let token = "";
let id = "";
const mail: string[] = [];
const sender = { async sendProTrial(_to: string, subject: string) { mail.push(subject); } };
mock.module("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => name === "qr_session" && token ? { value: token } : undefined }),
}));
mock.module("../lib/auth/deps", () => ({ getEmailSender: () => sender }));
const { POST } = await import("../app/api/account/pro-trial/route.ts");
const request = (body = {}) => POST(new Request("http://localhost/api/account/pro-trial", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
}));
const saved = { enabled: process.env.PRO_TRIAL_ENABLED, db: process.env.DATABASE_URL };
afterAll(async () => {
  await sql.end();
  if (saved.enabled === undefined) delete process.env.PRO_TRIAL_ENABLED;
  else process.env.PRO_TRIAL_ENABLED = saved.enabled;
  if (saved.db === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = saved.db;
});

suite("trial API and notifications", () => {
  beforeEach(async () => {
    process.env.DATABASE_URL = url!;
    process.env.PRO_TRIAL_ENABLED = "true";
    const [u] = await db.insert(schema.users).values({
      email: `${crypto.randomUUID()}@e2e.test`, emailVerifiedAt: new Date(), locale: "vi",
    }).returning();
    id = u!.id;
    token = (await createSession(db, id)).token;
    mail.length = 0;
  });

  test("no target, plan or time override, verified session only, flag controls new starts", async () => {
    expect((await request({ userId: id, days: 90 })).status).toBe(400);
    process.env.PRO_TRIAL_ENABLED = "false";
    expect((await request()).status).toBe(404);
    process.env.PRO_TRIAL_ENABLED = "true";
    await db.update(schema.users).set({ emailVerifiedAt: null }).where(eq(schema.users.id, id));
    expect((await request()).status).toBe(403);
    token = "";
    expect((await request()).status).toBe(401);
    expect(mail).toHaveLength(0);
  });

  test("one notification per milestone including failed retries and concurrent runs", async () => {
    const baseline = await getTrialStats(db);
    const response = await request();
    expect(response.status).toBe(200);
    const end = +new Date((await response.json()).endsAt);
    expect((await request()).status).toBe(409);
    expect(mail).toHaveLength(1);
    expect((await getTrialStats(db)).active).toBe(baseline.active + 1);
    process.env.PRO_TRIAL_ENABLED = "false";
    const notify = (days: number) => sendTrialNotices(db, sender, new Date(end - days * 86400000), id);
    const failed = { async sendProTrial() { throw new Error("Synthetic delivery failure"); } };
    expect(await sendTrialNotices(db, failed, new Date(end - 7 * 86400000), id)).toBe(0);
    await Promise.all([notify(7), notify(7)]);
    await notify(5);
    await notify(3);
    await notify(1);
    await notify(0);
    await notify(-1);
    expect(mail).toHaveLength(5);
    expect(mail.join(" ")).toContain("hết hạn");
    const events = await db.select().from(schema.proTrialEvents).where(eq(schema.proTrialEvents.userId, id));
    expect(events.filter(e => e.notifiedAt)).toHaveLength(5);
  });

  test("conversion stops future reminders even when the offer is disabled", async () => {
    const baseline = await getTrialStats(db);
    const { endsAt } = await (await request()).json();
    process.env.PRO_TRIAL_ENABLED = "false";
    await db.update(schema.users).set({ proTrialConvertedAt: new Date() }).where(eq(schema.users.id, id));
    for (const days of [7, 3, 1, 0]) {
      expect(await sendTrialNotices(db, sender, new Date(+new Date(endsAt) - days * 86400000), id)).toBe(0);
    }
    expect(mail).toHaveLength(1);
    expect((await getTrialStats(db)).converted).toBe(baseline.converted + 1);
  });
});
