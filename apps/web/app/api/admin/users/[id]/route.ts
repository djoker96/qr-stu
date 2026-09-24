import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { adminAccessResponse, resolveAdminAccessFromToken } from "@/lib/admin-guard";
import { managerTokenFromRequest } from "@/lib/auth/manager-cookie";
import { getAdminUserDetails } from "@/lib/admin-data";

export const runtime = "nodejs";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Context = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Context) {
  const db = getDb();
  const access = await resolveAdminAccessFromToken(db, managerTokenFromRequest(req));
  if (!access.ok) return adminAccessResponse(access);
  const { id } = await params;
  if (!uuid.test(id)) return NextResponse.json({ error: "invalid_id" }, { status: 400 });
  const details = await getAdminUserDetails(db, id);
  if (!details) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(details);
}

export async function PATCH(req: Request, { params }: Context) {
  const db = getDb();
  const access = await resolveAdminAccessFromToken(db, managerTokenFromRequest(req));
  if (!access.ok) return adminAccessResponse(access);
  const { id } = await params;
  if (!uuid.test(id)) return NextResponse.json({ error: "invalid_id" }, { status: 400 });
  const body = await req.json().catch(() => null) as { action?: string; reason?: string; confirmed?: boolean } | null;
  const action = body?.action;
  const reason = body?.reason?.trim();
  if (!(["suspend", "activate", "revokeSessions"].includes(action ?? "")) || !reason || reason.length > 500 || body?.confirmed !== true) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  if (id === access.user.id) return NextResponse.json({ error: "cannot_modify_self" }, { status: 400 });
  const result = await db.transaction(async (tx) => {
    const [target] = await tx.select({ status: schema.users.status, isAdmin: schema.users.isAdmin })
      .from(schema.users).where(eq(schema.users.id, id)).for("update").limit(1);
    if (!target) return "not_found";
    if (target.isAdmin || target.status === "deleted") return "forbidden";
    if (action === "suspend" && target.status !== "active") return "invalid_state";
    if (action === "activate" && target.status !== "suspended") return "invalid_state";
    if (action !== "revokeSessions") {
      await tx.update(schema.users).set({ status: action === "suspend" ? "suspended" : "active" })
        .where(eq(schema.users.id, id));
    }
    if (action !== "activate") await tx.delete(schema.userSessions).where(eq(schema.userSessions.userId, id));
    await tx.insert(schema.auditLogs).values({
      workspaceId: null, actorUserId: access.user.id,
      action: `admin:user:${action}`, targetType: "user", targetId: id,
      metadata: { reason, before: target.status, after: action === "revokeSessions" ? target.status : action === "suspend" ? "suspended" : "active" },
    });
    return "ok";
  });
  if (result !== "ok") return NextResponse.json({ error: result }, { status: result === "not_found" ? 404 : 409 });
  return NextResponse.json({ ok: true });
}
