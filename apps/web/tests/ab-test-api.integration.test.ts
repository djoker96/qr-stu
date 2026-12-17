import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import { eq } from "drizzle-orm";
import { createSession } from "@qr/auth";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";

let sessionToken = "";
mock.module("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => name === "qr_session" && sessionToken
      ? { value: sessionToken }
      : undefined,
  }),
}));

const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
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
const { POST: createTest } = await import(
  "../app/api/workspaces/[id]/campaigns/[campaignId]/ab-tests/route.ts"
);
const { PATCH: updateTest } = await import(
  "../app/api/workspaces/[id]/campaigns/[campaignId]/ab-tests/[abTestId]/route.ts"
);
let attackerWorkspaceId: string;
let victimCampaignId: string;

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE ab_test_variants, ab_tests, campaigns, workspace_members, workspaces, user_sessions, users RESTART IDENTITY CASCADE`;

  const [attacker] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: "ab-attacker@x.vn" }).returning();
  const [victim] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: "ab-victim@x.vn" }).returning();
  const [attackerWorkspace] = await db.insert(schema.workspaces).values({
    name: "Attacker",
    ownerId: attacker!.id,
  }).returning();
  const [victimWorkspace] = await db.insert(schema.workspaces).values({
    name: "Victim",
    ownerId: victim!.id,
  }).returning();
  await db.insert(schema.workspaceMembers).values([
    { workspaceId: attackerWorkspace!.id, userId: attacker!.id, role: "owner" },
    { workspaceId: victimWorkspace!.id, userId: victim!.id, role: "owner" },
  ]);
  const [victimCampaign] = await db.insert(schema.campaigns).values({
    workspaceId: victimWorkspace!.id,
    name: "Victim campaign",
  }).returning();

  sessionToken = (await createSession(db, attacker!.id)).token;
  attackerWorkspaceId = attackerWorkspace!.id;
  victimCampaignId = victimCampaign!.id;
});

afterAll(async () => {
  await sql.end();
});

d("A/B test HTTP authorization", () => {
  test("workspace A không thể tạo A/B test trong campaign của workspace B", async () => {
    const response = await createTest(
      new Request("http://localhost/api/ab-tests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Injected test" }),
      }),
      { params: Promise.resolve({ id: attackerWorkspaceId, campaignId: victimCampaignId }) },
    );

    expect(response.status).toBe(404);
  });

  test("không thể chọn variant thuộc A/B test khác làm winner", async () => {
    const [campaign] = await db.insert(schema.campaigns).values({
      workspaceId: attackerWorkspaceId,
      name: "Owned campaign",
    }).returning();
    const [testA, testB] = await db.insert(schema.abTests).values([
      { campaignId: campaign!.id, name: "Test A" },
      { campaignId: campaign!.id, name: "Test B" },
    ]).returning();
    const [foreignVariant] = await db.insert(schema.abTestVariants).values({
      abTestId: testB!.id,
      name: "Foreign",
      destination: "https://example.com/foreign",
      weight: 100,
    }).returning();

    const response = await updateTest(
      new Request("http://localhost/api/ab-tests", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "declare_winner", variantId: foreignVariant!.id }),
      }),
      {
        params: Promise.resolve({
          id: attackerWorkspaceId,
          campaignId: campaign!.id,
          abTestId: testA!.id,
        }),
      },
    );

    expect(response.status).toBe(404);
  });

  async function ownedTest() {
    const [campaign] = await db.insert(schema.campaigns).values({
      workspaceId: attackerWorkspaceId, name: "Owned campaign",
    }).returning();
    const [test] = await db.insert(schema.abTests).values({ campaignId: campaign!.id, name: "Owned test" }).returning();
    return { campaign: campaign!, test: test! };
  }

  async function patch(body: unknown, campaignId: string, abTestId: string) {
    return updateTest(new Request("http://localhost/api/ab-tests", {
      method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    }), { params: Promise.resolve({ id: attackerWorkspaceId, campaignId, abTestId }) });
  }

  test("protected fields are rejected without changing campaign, identity or winner", async () => {
    const { campaign, test } = await ownedTest();
    for (const extra of [
      { campaignId: victimCampaignId }, { id: crypto.randomUUID() },
      { winnerVariantId: crypto.randomUUID() }, { winningMetric: "scans" }, { createdAt: new Date().toISOString() },
    ]) {
      expect((await patch({ name: "Denied", ...extra }, campaign.id, test.id)).status).toBe(400);
      const [stored] = await db.select().from(schema.abTests).where(eq(schema.abTests.id, test.id));
      expect(stored).toEqual(test);
    }
  });

  test("an allowed edit succeeds and a winner can only be selected through the explicit action", async () => {
    const { campaign, test } = await ownedTest();
    const response = await patch({ name: "Renamed", status: "active", startDate: "2026-07-01" }, campaign.id, test.id);
    expect(response.status).toBe(200);
    expect((await response.json()).test.name).toBe("Renamed");
    const [variant] = await db.insert(schema.abTestVariants).values({
      abTestId: test.id, name: "Own", destination: "https://example.com/own", weight: 100,
    }).returning();
    expect((await patch({ action: "declare_winner", variantId: variant!.id, metric: "clicks" }, campaign.id, test.id)).status).toBe(200);
    const [stored] = await db.select().from(schema.abTests).where(eq(schema.abTests.id, test.id));
    expect(stored!.winnerVariantId).toBe(variant!.id);
    expect(stored!.winningMetric).toBe("clicks");
  });

  test("invalid bodies and action fallthrough cannot mutate the test", async () => {
    const { campaign, test } = await ownedTest();
    for (const body of [null, [], {}, { status: "invalid" }, { startDate: "invalid" },
      { action: "other", name: "Denied" }, { action: "declare_winner" },
      { action: "declare_winner", variantId: crypto.randomUUID(), campaignId: victimCampaignId }]) {
      expect((await patch(body, campaign.id, test.id)).status).toBe(400);
    }
    const malformed = await updateTest(new Request("http://localhost/api/ab-tests", {
      method: "PATCH", headers: { "content-type": "application/json" }, body: "{",
    }), { params: Promise.resolve({ id: attackerWorkspaceId, campaignId: campaign.id, abTestId: test.id }) });
    expect(malformed.status).toBe(400);
    const [stored] = await db.select().from(schema.abTests).where(eq(schema.abTests.id, test.id));
    expect(stored).toEqual(test);
  });

});
