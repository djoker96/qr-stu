// apps/web/app/api/workspaces/[id]/audit/route.ts
import { NextResponse } from "next/server";
import { inArray } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getMembership, listAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!(await getMembership(getDb(), id, user.id))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const rows = await listAudit(getDb(), id, 30);
  if (rows.length === 0) return NextResponse.json({ log: [] });

  const actorIds = [...new Set(rows.map((r) => r.actorUserId))];
  const actors = await getDb()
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
    metadata: r.metadata,
    createdAt: r.createdAt,
  }));
  return NextResponse.json({ log });
}
