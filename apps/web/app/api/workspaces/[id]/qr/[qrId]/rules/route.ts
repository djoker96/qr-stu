import { NextResponse } from "next/server";
import { and, eq, count } from "drizzle-orm";
import { getDb, schema, type RuleCondition } from "@qr/db";
import {
  createRule,
  listRules,
  rulesToCached,
  buildCachePayload,
  currentDestination,
} from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache } from "@/lib/qr/deps.ts";
import { ruleErrorStatus } from "@/lib/redirect-rule/deps.ts";

export const runtime = "nodejs";

/**
 * GET /api/workspaces/:id/qr/:qrId/rules
 *
 * List all redirect rules for a QR code.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string; qrId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id, qrId } = await params;
  try {
    await requireMembership(user.id, id, "qr:read");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const db = getDb();
    const rules = await listRules(db, id, qrId);
    return NextResponse.json({ rules });
  } catch (e) {
    const m = ruleErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

/**
 * POST /api/workspaces/:id/qr/:qrId/rules
 *
 * Create a new redirect rule.
 * Body: { conditions: RuleCondition, destination: string, priority?: number }
 *
 * Rebuilds KV cache with updated rules so the edge picks them up immediately.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string; qrId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id, qrId } = await params;
  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    conditions?: Record<string, unknown>;
    destination?: string;
    priority?: number;
  };

  if (!body.destination || typeof body.destination !== "string") {
    return NextResponse.json({ error: "destination is required" }, { status: 400 });
  }
  if (!body.conditions || typeof body.conditions !== "object") {
    return NextResponse.json({ error: "conditions is required" }, { status: 400 });
  }

  try {
    const db = getDb();
    const rule = await createRule(db, id, {
      qrId,
      conditions: body.conditions as RuleCondition,
      destination: body.destination,
      priority: body.priority,
    });

    // Rebuild KV cache with updated rules
    await refreshRulesInCache(db, id, qrId);

    return NextResponse.json({ rule }, { status: 201 });
  } catch (e) {
    const m = ruleErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

/**
 * Re-read the QR + all its rules, then write fresh payload to KV cache.
 */
async function refreshRulesInCache(
  db: ReturnType<typeof getDb>,
  workspaceId: string,
  qrId: string,
): Promise<void> {
  try {
    const [qr] = await db
      .select()
      .from(schema.qrCodes)
      .where(eq(schema.qrCodes.id, qrId))
      .limit(1);
    if (!qr || !qr.slug) return;

    const dest = await currentDestination(db, qrId);
    if (!dest) return;

    const rules = await listRules(db, workspaceId, qrId);
    const cachedRules = rulesToCached(rules);
    const [scans] = await db
      .select({ count: count() })
      .from(schema.qrScanEvents)
      .where(and(
        eq(schema.qrScanEvents.qrId, qrId),
        eq(schema.qrScanEvents.isBot, false),
      ));

    const cache = getQrCache();
    await cache.put(
      qr.slug,
      buildCachePayload({ ...qr, scanCount: scans?.count ?? 0 }, dest, cachedRules),
    );
  } catch {
    // Silent fail — cache refresh is best-effort
  }
}
