import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import { schema } from "@qr/db";
import { accountTier, workspaceAccountTier, accountPlan, startProTrial } from "../src/quota/account.ts";
import { ingestWebhook } from "../src/webhook/ingest.ts";

const url = process.env.TEST_DATABASE_URL;
const sql = postgres(url || "postgres://unused@127.0.0.1:1/unused", { max: 5 });
const db = drizzle(sql, { schema });
const suite = url ? describe : describe.skip;
const start = new Date("2026-12-23T16:15:50Z");
const end = new Date("2027-01-06T16:15:50Z");
let owner: string;
let ws: string;
const whereOwner = () => eq(schema.users.id, owner);

afterAll(() => sql.end());

suite("Pro trial per account", () => {
  beforeEach(async () => {
    const [user] = await db.insert(schema.users).values({
      email: `${crypto.randomUUID()}@trial.test`, emailVerifiedAt: start,
    }).returning();
    owner = user!.id;
    const [workspace] = await db.insert(schema.workspaces).values({ name: "Trial", ownerId: owner }).returning();
    ws = workspace!.id;
  });

  test("expired or cancelled plans do not grant access, grace has a hard boundary", async () => {
    await db.insert(schema.subscriptions).values([
      { workspaceId: ws, planTier: "premium", status: "expired" },
      { workspaceId: ws, planTier: "premium", status: "cancelled" },
      { workspaceId: ws, planTier: "pro", status: "grace", graceEndsAt: end },
    ]);
    expect(await accountTier(db, owner, start)).toBe("pro");
    expect(await accountTier(db, owner, end)).toBe("free");
  });

  test("exactly one concurrent claim, shared by all owned workspaces, expires without cron", async () => {
    const claims = await Promise.all(Array.from({ length: 5 }, () => startProTrial(db, owner, start)));
    expect(claims.filter(r => r.status === "active")).toHaveLength(1);
    expect(claims.filter(r => r.status === "already_used")).toHaveLength(4);
    const [second] = await db.insert(schema.workspaces).values({ name: "Second", ownerId: owner }).returning();
    expect(await workspaceAccountTier(db, second!.id, new Date(+end - 1))).toBe("pro");
    expect(await accountPlan(db, owner, end)).toMatchObject({ tier: "free", trial: "expired", endsAt: end });
    expect((await startProTrial(db, owner, end)).status).toBe("already_used");
    expect(await db.select().from(schema.subscriptions).where(eq(schema.subscriptions.workspaceId, ws))).toHaveLength(0);
    expect(await db.select().from(schema.paymentSessions).where(eq(schema.paymentSessions.workspaceId, ws))).toHaveLength(0);
  });

  test("requires verification and never overrides a paid plan", async () => {
    await db.update(schema.users).set({ emailVerifiedAt: null }).where(whereOwner());
    expect((await startProTrial(db, owner, start)).status).toBe("verification_required");
    await db.update(schema.users).set({ emailVerifiedAt: start }).where(whereOwner());
    await db.insert(schema.subscriptions).values({ workspaceId: ws, planTier: "premium" });
    expect((await startProTrial(db, owner, start)).status).toBe("paid_plan");
    expect(await accountTier(db, owner, end)).toBe("premium");
  });

  test("failed payment retains trial, first paid webhook converts once without trial credit", async () => {
    await startProTrial(db, owner, start);
    const paidAt = new Date(+start + 5 * 86400000);
    const [session] = await db.insert(schema.paymentSessions).values({
      workspaceId: ws, gateway: "vnpay", planTier: "pro", billingCycle: "monthly",
      amount: 149000, payContent: "TEST", expiresAt: new Date(+paidAt + 600000),
    }).returning();
    const event = { gateway: "vnpay" as const, eventId: crypto.randomUUID(), orderId: session!.id,
      success: true, amount: 149000, occurredAt: paidAt, raw: {} };
    await ingestWebhook(db, { ...event, eventId: crypto.randomUUID(), success: false });
    expect((await accountPlan(db, owner, paidAt)).trial).toBe("active");
    expect((await ingestWebhook(db, event)).status).toBe("processed");
    expect((await ingestWebhook(db, event)).status).toBe("duplicate");
    expect((await db.query.users.findFirst({ where: whereOwner() }))?.proTrialConvertedAt).toEqual(paidAt);
    const events = await db.select().from(schema.proTrialEvents).where(eq(schema.proTrialEvents.userId, owner));
    expect(events.map(e => e.kind).sort()).toEqual(["pro_trial_converted", "pro_trial_started"]);
    expect(await accountPlan(db, owner, end)).toMatchObject({ tier: "pro", trial: null });
    const sub = await db.query.subscriptions.findFirst({ where: eq(schema.subscriptions.workspaceId, ws) });
    expect(sub?.currentPeriodEnd).toEqual(new Date(+paidAt + 30 * 86400000));
    expect(sub?.credit).toBe(0);
  });
});
