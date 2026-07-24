/**
 * Geo/Device targeting — conditional redirect rules for dynamic QR codes.
 *
 * Each rule has conditions (country, device, OS, browser) and a destination URL.
 * Rules are evaluated by priority order. First match wins.
 * If no rule matches, the QR's default destination is used.
 */

import { eq, and } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema, type RuleCondition } from "@qr/db";

// ─── Types ──────────────────────────────────────────────────

export interface RedirectRuleRow {
  id: string;
  qrId: string;
  priority: number;
  conditions: RuleCondition;
  destination: string;
  isActive: boolean;
  createdAt: Date;
}

export interface CreateRuleInput {
  qrId: string;
  conditions: RuleCondition;
  destination: string;
  priority?: number;
}

export interface UpdateRulePatch {
  conditions?: RuleCondition;
  destination?: string;
  priority?: number;
  isActive?: boolean;
}

/** Lightweight shape sent to the redirect edge via cache. */
export interface CachedRule {
  conditions: RuleCondition;
  destination: string;
}

/** Scan context used for rule evaluation at the edge. */
export interface ScanContext {
  country?: string | null;
  device?: string | null;
  os?: string | null;
  browser?: string | null;
}

// ─── Errors ─────────────────────────────────────────────────

export class RuleNotFoundError extends Error {
  constructor(public ruleId: string) {
    super(`Redirect rule not found: ${ruleId}`);
    this.name = "RuleNotFoundError";
  }
}

// ─── Helpers ────────────────────────────────────────────────

function rowFromDb(row: typeof schema.qrRedirectRules.$inferSelect): RedirectRuleRow {
  return {
    id: row.id,
    qrId: row.qrId,
    priority: row.priority,
    conditions: row.conditions as RuleCondition,
    destination: row.destination,
    isActive: row.isActive,
    createdAt: row.createdAt,
  };
}

// ─── CRUD ───────────────────────────────────────────────────

export async function createRule(
  db: Db,
  workspaceId: string,
  input: CreateRuleInput,
): Promise<RedirectRuleRow> {
  await assertQrInWorkspace(db, workspaceId, input.qrId);

  const [row] = await db
    .insert(schema.qrRedirectRules)
    .values({
      qrId: input.qrId,
      conditions: input.conditions,
      destination: input.destination,
      priority: input.priority ?? 0,
    })
    .returning();

  if (!row) throw new Error("Failed to create redirect rule");
  return rowFromDb(row);
}

export async function listRules(
  db: Db,
  workspaceId: string,
  qrId: string,
): Promise<RedirectRuleRow[]> {
  await assertQrInWorkspace(db, workspaceId, qrId);

  const rows = await db
    .select()
    .from(schema.qrRedirectRules)
    .where(eq(schema.qrRedirectRules.qrId, qrId))
    .orderBy(schema.qrRedirectRules.priority);

  return rows.map(rowFromDb);
}

export async function updateRule(
  db: Db,
  workspaceId: string,
  ruleId: string,
  patch: UpdateRulePatch,
): Promise<RedirectRuleRow> {
  // Verify rule belongs to a QR in this workspace
  const existing = await getRuleWithWorkspace(db, ruleId, workspaceId);
  if (!existing) throw new RuleNotFoundError(ruleId);

  const setFields: Record<string, unknown> = {};
  if (patch.conditions !== undefined) setFields.conditions = patch.conditions;
  if (patch.destination !== undefined) setFields.destination = patch.destination;
  if (patch.priority !== undefined) setFields.priority = patch.priority;
  if (patch.isActive !== undefined) setFields.isActive = patch.isActive;

  const [updated] = await db
    .update(schema.qrRedirectRules)
    .set(setFields)
    .where(eq(schema.qrRedirectRules.id, ruleId))
    .returning();

  if (!updated) throw new RuleNotFoundError(ruleId);
  return rowFromDb(updated);
}

export async function deleteRule(
  db: Db,
  workspaceId: string,
  ruleId: string,
): Promise<void> {
  const existing = await getRuleWithWorkspace(db, ruleId, workspaceId);
  if (!existing) throw new RuleNotFoundError(ruleId);

  await db
    .delete(schema.qrRedirectRules)
    .where(eq(schema.qrRedirectRules.id, ruleId));
}

// ─── Rule Evaluation (pure function, usable in redirect edge) ───

/**
 * Evaluate rules against scan context.
 * Returns the first matching rule's destination, or null if no match.
 */
export function evaluateRules(
  rules: CachedRule[],
  context: ScanContext,
): string | null {
  for (const rule of rules) {
    if (matchesCondition(rule.conditions, context)) {
      return rule.destination;
    }
  }
  return null;
}

function matchesCondition(
  cond: RuleCondition,
  ctx: ScanContext,
): boolean {
  // Country: if specified, must match
  if (cond.countries && cond.countries.length > 0) {
    if (!ctx.country || !cond.countries.includes(ctx.country)) {
      return false;
    }
  }

  // Device: if specified, must match
  if (cond.devices && cond.devices.length > 0) {
    if (!ctx.device || !cond.devices.includes(ctx.device as "mobile" | "desktop")) {
      return false;
    }
  }

  // OS: if specified, must match
  if (cond.os && cond.os.length > 0) {
    if (!ctx.os || !cond.os.includes(ctx.os)) {
      return false;
    }
  }

  // Browser: if specified, must match
  if (cond.browsers && cond.browsers.length > 0) {
    if (!ctx.browser || !cond.browsers.includes(ctx.browser)) {
      return false;
    }
  }

  return true; // all specified conditions matched (or none specified → wildcard)
}

/**
 * Build cache-ready rules from full rule rows.
 */
export function rulesToCached(rules: RedirectRuleRow[]): CachedRule[] {
  return rules
    .filter((r) => r.isActive)
    .sort((a, b) => a.priority - b.priority)
    .map((r) => ({
      conditions: r.conditions,
      destination: r.destination,
    }));
}

// ─── Internal helpers ───────────────────────────────────────

async function getRuleWithWorkspace(
  db: Db,
  ruleId: string,
  workspaceId: string,
): Promise<typeof schema.qrRedirectRules.$inferSelect | null> {
  const [row] = await db
    .select()
    .from(schema.qrRedirectRules)
    .innerJoin(schema.qrCodes, eq(schema.qrCodes.id, schema.qrRedirectRules.qrId))
    .where(
      and(
        eq(schema.qrRedirectRules.id, ruleId),
        eq(schema.qrCodes.workspaceId, workspaceId),
      ),
    )
    .limit(1);

  return row ? row.qr_redirect_rules : null;
}

async function assertQrInWorkspace(
  db: Db,
  workspaceId: string,
  qrId: string,
): Promise<void> {
  const [qr] = await db
    .select({ id: schema.qrCodes.id })
    .from(schema.qrCodes)
    .where(
      and(
        eq(schema.qrCodes.id, qrId),
        eq(schema.qrCodes.workspaceId, workspaceId),
      ),
    )
    .limit(1);

  if (!qr) throw new RuleNotFoundError(qrId);
}
