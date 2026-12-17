import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import {
  updateAbTest, declareWinner, AbTestInputError, AbTestNotFoundError, VariantNotFoundError,
  type AbTestScope,
} from "../src/ab-test.ts";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("A/B security tests require an isolated TEST_DATABASE_URL");
const sql = postgres(url, { max: 2, onnotice: () => {} });
const db = drizzle(sql, { schema });
await sql`select 1`;
let scope: AbTestScope;
let workspaceB: string;
let campaignB: string;
let testB: string;
let ownVariant: string;
let otherVariant: string;

async function row() {
  const [test] = await db.select().from(schema.abTests).where(eq(schema.abTests.id, scope.testId));
  return test!;
}

beforeEach(async () => {
  await sql`TRUNCATE users RESTART IDENTITY CASCADE`;
  const [a, b] = await db.insert(schema.users).values([
    { email: "ab-core-a@example.com" }, { email: "ab-core-b@example.com" },
  ]).returning();
  const [wa, wb] = await db.insert(schema.workspaces).values([
    { ownerId: a!.id, name: "A" }, { ownerId: b!.id, name: "B" },
  ]).returning();
  workspaceB = wb!.id;
  const [ca, cb] = await db.insert(schema.campaigns).values([
    { workspaceId: wa!.id, name: "Campaign A" }, { workspaceId: wb!.id, name: "Campaign B" },
  ]).returning();
  campaignB = cb!.id;
  const [ta, other, tb] = await db.insert(schema.abTests).values([
    { campaignId: ca!.id, name: "Owned test" }, { campaignId: ca!.id, name: "Other test" },
    { campaignId: cb!.id, name: "Foreign test" },
  ]).returning();
  scope = { workspaceId: wa!.id, campaignId: ca!.id, testId: ta!.id };
  testB = tb!.id;
  const [v1, v2] = await db.insert(schema.abTestVariants).values([
    { abTestId: ta!.id, name: "Own", destination: "https://example.com/own" },
    { abTestId: other!.id, name: "Other", destination: "https://example.com/other" },
  ]).returning();
  ownVariant = v1!.id;
  otherVariant = v2!.id;
});

afterAll(async () => { await sql.end(); });

describe("A/B test core security boundaries", () => {
  test("runtime protected fields cannot bypass TypeScript types or partially update a row", async () => {
    const before = await row();
    for (const extra of [
      { campaignId: campaignB }, { id: crypto.randomUUID() }, { winnerVariantId: otherVariant },
      { winningMetric: "clicks" }, { createdAt: new Date() }, { unknown: "value" },
    ]) {
      await expect(updateAbTest(db, scope, { name: "Should not change", ...extra })).rejects.toBeInstanceOf(AbTestInputError);
      expect(await row()).toEqual(before);
    }
  });

  test("allowed fields are validated and nullable dates can be cleared", async () => {
    const changed = await updateAbTest(db, scope, {
      name: " Renamed ", status: "active", startDate: "2026-07-01T00:00:00Z", endDate: "2026-07-31T00:00:00Z",
    });
    expect(changed.name).toBe("Renamed");
    expect(changed.status).toBe("active");
    expect(changed.campaignId).toBe(scope.campaignId);
    expect(changed.winnerVariantId).toBeNull();
    expect(changed.startDate!.toISOString()).toBe("2026-07-01T00:00:00.000Z");
    const cleared = await updateAbTest(db, scope, { startDate: null, endDate: null });
    expect(cleared.startDate).toBeNull();
    expect(cleared.endDate).toBeNull();
  });

  test("invalid shapes, dates and partial date ranges leave the row unchanged", async () => {
    await updateAbTest(db, scope, { startDate: "2026-07-10", endDate: "2026-07-20" });
    const before = await row();
    for (const patch of [null, [], {}, { status: "unexpected" }, { name: " " },
      { startDate: "not-a-date" }, { startDate: "2026-07-21" }, { endDate: "2026-07-01" }]) {
      await expect(updateAbTest(db, scope, patch)).rejects.toBeInstanceOf(AbTestInputError);
      expect(await row()).toEqual(before);
    }
  });

  test("workspace, campaign and test must all match at the write boundary", async () => {
    const before = await row();
    for (const wrong of [
      { ...scope, workspaceId: workspaceB }, { ...scope, campaignId: campaignB },
      { ...scope, testId: testB },
    ]) {
      await expect(updateAbTest(db, wrong, { name: "Denied" })).rejects.toBeInstanceOf(AbTestNotFoundError);
      await expect(declareWinner(db, wrong, ownVariant)).rejects.toBeInstanceOf(AbTestNotFoundError);
    }
    expect(await row()).toEqual(before);
  });

  test("winner changes go through the scoped variant ownership check", async () => {
    await expect(declareWinner(db, scope, otherVariant)).rejects.toBeInstanceOf(VariantNotFoundError);
    await expect(declareWinner(db, scope, ownVariant, "unknown")).rejects.toBeInstanceOf(AbTestInputError);
    await expect(declareWinner(db, scope, "not-a-uuid")).rejects.toBeInstanceOf(AbTestInputError);
    expect((await row()).winnerVariantId).toBeNull();
    const result = await declareWinner(db, scope, ownVariant, "clicks");
    expect(result.winnerVariantId).toBe(ownVariant);
    expect(result.winningMetric).toBe("clicks");
    expect(result.status).toBe("ended");
  });

  test("a successful earlier precheck cannot authorize a later write after ownership changes", async () => {
    const [campaign] = await db.select().from(schema.campaigns).where(eq(schema.campaigns.id, scope.campaignId));
    expect(campaign!.workspaceId).toBe(scope.workspaceId);
    const before = await row();
    // Deterministic interleaving: the fixture move commits between check and write.
    await db.update(schema.campaigns).set({ workspaceId: workspaceB }).where(eq(schema.campaigns.id, scope.campaignId));
    await expect(updateAbTest(db, scope, { name: "Denied" })).rejects.toBeInstanceOf(AbTestNotFoundError);
    await expect(declareWinner(db, scope, ownVariant)).rejects.toBeInstanceOf(AbTestNotFoundError);
    expect(await row()).toEqual(before);
  });
});
