/**
 * Geo/Device targeting — conditional redirect rules for dynamic QR codes.
 *
 * Each rule has conditions (country, device, OS, browser) and a destination URL.
 * Rules are evaluated by priority order. First match wins.
 * If no rule matches, the QR's default destination is used.
 */

import { eq, and, count, max } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema, type RuleCondition } from "@qr/db";
import { ContentValidationError } from "./content.ts";
import { isRedirectUrl, isRuleCondition, MAX_REDIRECT_RULES } from "./rule-validation.ts";

export { evaluateRules, type ScanContext } from "./route-matching.ts";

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
  validateRule(input);
  return db.transaction(async (tx) => {
    // Serialize concurrent additions so the limit also applies outside the creation wizard.
    const [qr] = await tx.select({ type: schema.qrCodes.type }).from(schema.qrCodes)
      .where(and(eq(schema.qrCodes.id, input.qrId), eq(schema.qrCodes.workspaceId, workspaceId)))
      .for("update");
    if (!qr) throw new RuleNotFoundError(input.qrId);
    if (qr.type !== "dynamic") throw new ContentValidationError("Đích chỉ áp dụng cho QR động");
    const [total] = await tx.select({ n: count(), last: max(schema.qrRedirectRules.priority) }).from(schema.qrRedirectRules)
      .where(eq(schema.qrRedirectRules.qrId, input.qrId));
    if (total!.n >= MAX_REDIRECT_RULES) throw new ContentValidationError("Quá số quy tắc đích");

    const [row] = await tx.insert(schema.qrRedirectRules).values({
      qrId: input.qrId,
      conditions: input.conditions,
      destination: input.destination,
      priority: input.priority ?? Math.min(2_147_483_647, (total?.last ?? -1) + 1),
    }).returning();
    if (!row) throw new Error("Failed to create redirect rule");
    return rowFromDb(row);
  });
}

function validateRule({ conditions, destination, priority, isActive }: UpdateRulePatch) {
  if (!isRuleCondition(conditions) || !isRedirectUrl(destination)) {
    throw new ContentValidationError("Quy tắc đích không hợp lệ");
  }
  if (priority !== undefined && (!Number.isInteger(priority) || priority < -2_147_483_648 || priority > 2_147_483_647)) {
    throw new ContentValidationError("Thứ tự quy tắc không hợp lệ");
  }
  if (isActive !== undefined && typeof isActive !== "boolean") throw new ContentValidationError("Trạng thái không hợp lệ");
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
    .orderBy(schema.qrRedirectRules.priority, schema.qrRedirectRules.createdAt, schema.qrRedirectRules.id);

  return rows.map(rowFromDb);
}

export async function updateRule(
  db: Db,
  workspaceId: string,
  ruleId: string,
  patch: UpdateRulePatch,
  qrId?: string,
): Promise<RedirectRuleRow> {
  // Verify rule belongs to a QR in this workspace
  const existing = await getRuleWithWorkspace(db, ruleId, workspaceId);
  if (!existing || (qrId !== undefined && existing.qrId !== qrId)) throw new RuleNotFoundError(ruleId);

  validateRule({ ...existing, ...patch });
  const setFields: Record<string, unknown> = {};
  if (patch.conditions !== undefined) setFields.conditions = patch.conditions;
  if (patch.destination !== undefined) setFields.destination = patch.destination;
  if (patch.priority !== undefined) setFields.priority = patch.priority;
  if (patch.isActive !== undefined) setFields.isActive = patch.isActive;
  if (!Object.keys(setFields).length) throw new ContentValidationError("Thiếu thay đổi quy tắc");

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
  qrId?: string,
): Promise<void> {
  const existing = await getRuleWithWorkspace(db, ruleId, workspaceId);
  if (!existing || (qrId !== undefined && existing.qrId !== qrId)) throw new RuleNotFoundError(ruleId);

  await db
    .delete(schema.qrRedirectRules)
    .where(eq(schema.qrRedirectRules.id, ruleId));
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
