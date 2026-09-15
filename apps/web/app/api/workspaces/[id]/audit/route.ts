// apps/web/app/api/workspaces/[id]/audit/route.ts
import { NextResponse } from "next/server";
import { eq, and, desc, inArray, gte, lte } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard";
import { escapeCsvCell } from "@/lib/csv.ts";

export const runtime = "nodejs";

/**
 * GET /api/workspaces/:id/audit
 *
 * List audit log entries for the workspace.
 * Supports filtering:
 *   ?action=qr:create&actorUserId=...&from=...&to=...&limit=50
 *   ?export=csv  → returns CSV file
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!(await getMembership(getDb(), id, user.id))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const actionFilter = url.searchParams.get("action");
  const actorFilter = url.searchParams.get("actorUserId");
  const fromDate = url.searchParams.get("from");
  const toDate = url.searchParams.get("to");
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "50", 10) || 50, 200);

  // Build conditions
  const conditions = [eq(schema.auditLogs.workspaceId, id)];
  if (actionFilter) conditions.push(eq(schema.auditLogs.action, actionFilter));
  if (actorFilter) conditions.push(eq(schema.auditLogs.actorUserId, actorFilter));
  if (fromDate) conditions.push(gte(schema.auditLogs.createdAt, new Date(fromDate)));
  if (toDate) conditions.push(lte(schema.auditLogs.createdAt, new Date(toDate)));

  const db = getDb();
  const rows = await db
    .select()
    .from(schema.auditLogs)
    .where(and(...conditions))
    .orderBy(desc(schema.auditLogs.createdAt))
    .limit(limit);

  if (rows.length === 0) {
    if (url.searchParams.get("export") === "csv") {
      return new NextResponse("action,actor,target,details,createdAt\n", {
        headers: { "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=audit.csv" },
      });
    }
    return NextResponse.json({ log: [] });
  }

  // Resolve actor names
  const actorIds = [...new Set(rows.map((r) => r.actorUserId))];
  const actors = await db
    .select({ id: schema.users.id, email: schema.users.email, name: schema.users.name })
    .from(schema.users)
    .where(inArray(schema.users.id, actorIds));
  const actorMap = new Map(actors.map((a) => [a.id, a]));

  const log = rows.map((r) => ({
    id: r.id,
    action: r.action,
    actorEmail: actorMap.get(r.actorUserId)?.email ?? r.actorUserId,
    actorName: actorMap.get(r.actorUserId)?.name ?? null,
    targetId: r.targetId,
    targetType: r.targetType,
    metadata: r.metadata,
    createdAt: r.createdAt,
  }));

  // CSV export
  if (url.searchParams.get("export") === "csv") {
    const header = "action,actor,targetId,targetType,details,createdAt\n";
    const csvRows = log.map((r) => {
      return [
        r.action,
        r.actorEmail,
        r.targetId,
        r.targetType,
        r.metadata ? JSON.stringify(r.metadata) : "",
        r.createdAt.toISOString(),
      ].map(escapeCsvCell).join(",");
    }).join("\n");
    return new NextResponse(header + csvRows, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": "attachment; filename=audit.csv",
      },
    });
  }

  return NextResponse.json({ log });
}
