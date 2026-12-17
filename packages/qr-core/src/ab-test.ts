/**
 * A/B Testing — multi-variant campaign optimization.
 *
 * Variants are assigned deterministically via visitorHash so
 * the same visitor always sees the same variant.
 */

import { eq, and, inArray } from "drizzle-orm";
import { createHash } from "node:crypto";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";

// ─── Types ──────────────────────────────────────────────────

export interface AbTest {
  id: string;
  campaignId: string;
  name: string;
  status: "draft" | "active" | "ended";
  winningMetric: string | null;
  winnerVariantId: string | null;
  startDate: Date | null;
  endDate: Date | null;
  createdAt: Date;
}

export interface AbTestVariant {
  id: string;
  abTestId: string;
  name: string;
  destination: string;
  weight: number;
  createdAt: Date;
}

// ─── Errors ─────────────────────────────────────────────────

export class AbTestNotFoundError extends Error {
  constructor() {
    super("A/B test not found");
    this.name = "AbTestNotFoundError";
  }
}

export class VariantNotFoundError extends Error {
  constructor() {
    super("Variant not found");
    this.name = "VariantNotFoundError";
  }
}

export class AbTestInputError extends Error {
  constructor(message = "Invalid A/B test update") {
    super(message);
    this.name = "AbTestInputError";
  }
}

export interface AbTestScope {
  workspaceId: string;
  campaignId: string;
  testId: string;
}

type AbTestPatch = Partial<Pick<AbTest, "name" | "status" | "startDate" | "endDate">>;

function editablePatch(input: unknown): AbTestPatch {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new AbTestInputError();
  const values = input as Record<string, unknown>;
  const allowed = ["name", "status", "startDate", "endDate"];
  if (Object.keys(values).some((key) => !allowed.includes(key))) throw new AbTestInputError();
  const patch: AbTestPatch = {};
  if (values.name !== undefined) {
    if (typeof values.name !== "string" || !values.name.trim()) throw new AbTestInputError();
    patch.name = values.name.trim();
  }
  if (values.status !== undefined) {
    if (values.status !== "draft" && values.status !== "active" && values.status !== "ended") throw new AbTestInputError();
    patch.status = values.status;
  }
  for (const field of ["startDate", "endDate"] as const) {
    const value = values[field];
    if (value === undefined) continue;
    if (value === null) { patch[field] = null; continue; }
    if (typeof value !== "string" && !(value instanceof Date)) throw new AbTestInputError();
    const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
    if (!Number.isFinite(date.getTime())) throw new AbTestInputError();
    patch[field] = date;
  }
  if (Object.keys(patch).length === 0) throw new AbTestInputError();
  return patch;
}

function scopedTest(db: Db, scope: AbTestScope) {
  return and(
    eq(schema.abTests.id, scope.testId),
    eq(schema.abTests.campaignId, scope.campaignId),
    inArray(schema.abTests.campaignId, db.select({ id: schema.campaigns.id })
      .from(schema.campaigns).where(eq(schema.campaigns.workspaceId, scope.workspaceId))),
  );
}

// ─── Helpers ────────────────────────────────────────────────

function testFromRow(row: typeof schema.abTests.$inferSelect): AbTest {
  return {
    id: row.id,
    campaignId: row.campaignId,
    name: row.name,
    status: row.status as "draft" | "active" | "ended",
    winningMetric: row.winningMetric,
    winnerVariantId: row.winnerVariantId,
    startDate: row.startDate,
    endDate: row.endDate,
    createdAt: row.createdAt,
  };
}

function variantFromRow(row: typeof schema.abTestVariants.$inferSelect): AbTestVariant {
  return {
    id: row.id,
    abTestId: row.abTestId,
    name: row.name,
    destination: row.destination,
    weight: row.weight,
    createdAt: row.createdAt,
  };
}

// ─── A/B Test CRUD ──────────────────────────────────────────

export async function createAbTest(
  db: Db,
  campaignId: string,
  name: string,
): Promise<AbTest> {
  const [row] = await db
    .insert(schema.abTests)
    .values({ campaignId, name })
    .returning();
  if (!row) throw new Error("Failed to create A/B test");
  return testFromRow(row);
}

export async function listAbTests(db: Db, campaignId: string): Promise<AbTest[]> {
  const rows = await db
    .select()
    .from(schema.abTests)
    .where(eq(schema.abTests.campaignId, campaignId))
    .orderBy(schema.abTests.createdAt);
  return rows.map(testFromRow);
}

export async function getAbTest(db: Db, testId: string): Promise<AbTest> {
  const [row] = await db.select().from(schema.abTests).where(eq(schema.abTests.id, testId)).limit(1);
  if (!row) throw new AbTestNotFoundError();
  return testFromRow(row);
}

export async function updateAbTest(
  db: Db,
  scope: AbTestScope,
  input: unknown,
): Promise<AbTest> {
  const patch = editablePatch(input);
  return db.transaction(async (tx) => {
    const [existing] = await tx.select().from(schema.abTests).where(scopedTest(tx, scope)).for("update");
    if (!existing) throw new AbTestNotFoundError();
    const start = patch.startDate !== undefined ? patch.startDate : existing.startDate;
    const end = patch.endDate !== undefined ? patch.endDate : existing.endDate;
    if (start && end && end < start) throw new AbTestInputError("End date must follow start date");
    const [row] = await tx.update(schema.abTests).set(patch).where(scopedTest(tx, scope)).returning();
    if (!row) throw new AbTestNotFoundError();
    return testFromRow(row);
  });
}

export async function deleteAbTest(db: Db, testId: string): Promise<void> {
  const [row] = await db.delete(schema.abTests).where(eq(schema.abTests.id, testId)).returning({ id: schema.abTests.id });
  if (!row) throw new AbTestNotFoundError();
}

// ─── Variant CRUD ───────────────────────────────────────────

export async function createVariant(
  db: Db,
  abTestId: string,
  name: string,
  destination: string,
  weight: number = 50,
): Promise<AbTestVariant> {
  const [row] = await db.insert(schema.abTestVariants).values({ abTestId, name, destination, weight }).returning();
  if (!row) throw new Error("Failed to create variant");
  return variantFromRow(row);
}

export async function listVariants(db: Db, abTestId: string): Promise<AbTestVariant[]> {
  const rows = await db
    .select()
    .from(schema.abTestVariants)
    .where(eq(schema.abTestVariants.abTestId, abTestId))
    .orderBy(schema.abTestVariants.createdAt);
  return rows.map(variantFromRow);
}

export async function updateVariant(
  db: Db,
  variantId: string,
  patch: Partial<{ name: string; destination: string; weight: number }>,
): Promise<AbTestVariant> {
  const [row] = await db.update(schema.abTestVariants).set(patch).where(eq(schema.abTestVariants.id, variantId)).returning();
  if (!row) throw new VariantNotFoundError();
  return variantFromRow(row);
}

export async function deleteVariant(db: Db, variantId: string): Promise<void> {
  const [row] = await db.delete(schema.abTestVariants).where(eq(schema.abTestVariants.id, variantId)).returning({ id: schema.abTestVariants.id });
  if (!row) throw new VariantNotFoundError();
}

// ─── Edge allocation ────────────────────────────────────────

/**
 * Deterministic variant selection based on visitor hash.
 * Same visitor → same variant every time.
 */
export function selectVariant(
  variants: AbTestVariant[],
  visitorHash: string,
): AbTestVariant | null {
  if (variants.length === 0) return null;
  if (variants.length === 1) return variants[0]!;

  // Normalize weights to sum to 100
  const totalWeight = variants.reduce((s, v) => s + v.weight, 0);
  if (totalWeight <= 0) return variants[0]!;

  // Deterministic hash → bucket 0..totalWeight
  const hash = createHash("md5").update(visitorHash).digest("hex");
  const bucket = parseInt(hash.slice(0, 8), 16) % totalWeight;

  let cumulative = 0;
  for (const v of variants) {
    cumulative += v.weight;
    if (bucket < cumulative) return v;
  }

  return variants[variants.length - 1]!;
}

/**
 * Declare winner variant for an A/B test.
 */
export async function declareWinner(
  db: Db,
  scope: AbTestScope,
  variantId: string,
  metric: string = "scans",
): Promise<AbTest> {
  if (typeof variantId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(variantId)
    || (metric !== "scans" && metric !== "clicks")) throw new AbTestInputError();
  return db.transaction(async (tx) => {
    const [test] = await tx.select({ id: schema.abTests.id }).from(schema.abTests)
      .where(scopedTest(tx, scope)).for("update");
    if (!test) throw new AbTestNotFoundError();
    const [variant] = await tx.select({ id: schema.abTestVariants.id }).from(schema.abTestVariants)
      .where(and(eq(schema.abTestVariants.id, variantId), eq(schema.abTestVariants.abTestId, scope.testId))).for("update");
    if (!variant) throw new VariantNotFoundError();
    const [row] = await tx.update(schema.abTests)
      .set({ winnerVariantId: variantId, winningMetric: metric, status: "ended" })
      .where(scopedTest(tx, scope)).returning();
    if (!row) throw new AbTestNotFoundError();
    return testFromRow(row);
  });
}
