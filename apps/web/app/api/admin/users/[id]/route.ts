import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { adminAccessResponse, resolveAdminAccessFromToken } from "@/lib/admin-guard.ts";

export const runtime = "nodejs";

const VALID_ACTIONS = ["suspend", "activate", "toggleAdmin"] as const;
type Action = (typeof VALID_ACTIONS)[number];

function tokenFromRequest(req: Request): string | null {
  const cookieHeader = req.headers.get("cookie") ?? "";
  const match = cookieHeader.match(/qr_session=([^;]+)/);
  return match?.[1] ?? null;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const db = getDb();
  const token = tokenFromRequest(req);
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const access = await resolveAdminAccessFromToken(db, token);
  if (!access.ok) return adminAccessResponse(access);
  const admin = access.user;

  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { action?: string };

  if (!body.action || !VALID_ACTIONS.includes(body.action as Action)) {
    return NextResponse.json({ error: "invalid_action" }, { status: 400 });
  }
  const action = body.action as Action;

  if (id === admin.id && (action === "suspend" || action === "toggleAdmin")) {
    return NextResponse.json({ error: "cannot_modify_self" }, { status: 400 });
  }

  if (action === "suspend") {
    await db.update(schema.users).set({ status: "suspended" }).where(eq(schema.users.id, id));
  } else if (action === "activate") {
    await db.update(schema.users).set({ status: "active" }).where(eq(schema.users.id, id));
  } else {
    const [target] = await db
      .select({ isAdmin: schema.users.isAdmin })
      .from(schema.users)
      .where(eq(schema.users.id, id))
      .limit(1);
    if (!target) return NextResponse.json({ error: "not_found" }, { status: 404 });
    await db.update(schema.users).set({ isAdmin: !target.isAdmin }).where(eq(schema.users.id, id));
  }

  return NextResponse.json({ ok: true });
}
