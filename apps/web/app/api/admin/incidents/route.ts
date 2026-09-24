import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { checkQuotaAlerts } from "@qr/billing-core";
import { adminAccessResponse, getAdminAccess } from "@/lib/admin-guard.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/admin/incidents
 *
 * List service incidents + quota alerts.
 * Query: ?alerts=1 to include quota alerts
 */
export async function GET(req: Request) {
  const access = await getAdminAccess();
  if (!access.ok) return adminAccessResponse(access);
  const db = getDb();

  const url = new URL(req.url);
  const includeAlerts = url.searchParams.get("alerts") === "1";

  const incidents = await db
    .select()
    .from(schema.serviceIncidents)
    .orderBy(desc(schema.serviceIncidents.createdAt))
    .limit(50);

  let quotaAlerts: unknown[] = [];
  if (includeAlerts) {
    quotaAlerts = await checkQuotaAlerts(db);
  }

  return NextResponse.json({ incidents, quotaAlerts });
}

/**
 * POST /api/admin/incidents
 *
 * Create a service incident.
 * Body: { type, severity, title, description? }
 */
export async function POST(req: Request) {
  const access = await getAdminAccess();
  if (!access.ok) return adminAccessResponse(access);
  const db = getDb();

  const body = (await req.json().catch(() => ({}))) as {
    type?: string;
    severity?: string;
    title?: string;
    description?: string;
  };

  if (!body.type || !body.severity || !body.title) {
    return NextResponse.json({ error: "type, severity, title required" }, { status: 400 });
  }

  const validTypes = ["outage", "degradation", "maintenance"];
  const validSeverities = ["critical", "major", "minor"];

  if (!validTypes.includes(body.type)) {
    return NextResponse.json({ error: `type must be: ${validTypes.join(", ")}` }, { status: 400 });
  }
  if (!validSeverities.includes(body.severity)) {
    return NextResponse.json({ error: `severity must be: ${validSeverities.join(", ")}` }, { status: 400 });
  }

  const incident = await db.transaction(async (tx) => {
    const [row] = await tx.insert(schema.serviceIncidents).values({
      type: body.type!,
      severity: body.severity!,
      title: body.title!,
      description: body.description ?? null,
      status: "investigating",
    }).returning();
    await tx.insert(schema.auditLogs).values({ workspaceId: null, actorUserId: access.user.id,
      action: "admin:incident:create", targetType: "incident", targetId: row!.id });
    return row;
  });

  return NextResponse.json({ incident }, { status: 201 });
}
