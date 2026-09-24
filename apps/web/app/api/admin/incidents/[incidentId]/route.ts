import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { adminAccessResponse, getAdminAccess } from "@/lib/admin-guard.ts";

export const runtime = "nodejs";

/**
 * PATCH /api/admin/incidents/:incidentId
 *
 * Update incident status (e.g., mark as resolved).
 * Body: { status: "investigating" | "identified" | "monitoring" | "resolved" }
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ incidentId: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return adminAccessResponse(access);
  const { incidentId } = await params;
  const db = getDb();

  const body = (await req.json().catch(() => ({}))) as { status?: string };

  const validStatuses = ["investigating", "identified", "monitoring", "resolved"];
  if (!body.status || !validStatuses.includes(body.status)) {
    return NextResponse.json({ error: `status must be: ${validStatuses.join(", ")}` }, { status: 400 });
  }

  const incident = await db.transaction(async (tx) => {
    const [row] = await tx.update(schema.serviceIncidents).set({
      status: body.status,
      resolvedAt: body.status === "resolved" ? new Date() : undefined,
    }).where(eq(schema.serviceIncidents.id, incidentId)).returning();
    if (row) await tx.insert(schema.auditLogs).values({ workspaceId: null, actorUserId: access.user.id,
      action: "admin:incident:status", targetType: "incident", targetId: incidentId,
      metadata: { status: body.status } });
    return row;
  });

  if (!incident) {
    return NextResponse.json({ error: "Incident not found" }, { status: 404 });
  }

  return NextResponse.json({ incident });
}
