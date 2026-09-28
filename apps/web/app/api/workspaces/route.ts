import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb, type Db } from "@qr/db";
import { accountTier, accountWorkspaceCount, canCreateWorkspace, getLimits } from "@qr/billing-core";
import { createWorkspace, listForUser } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { quotaExceededResponse } from "@/lib/plan-guard.ts";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ workspaces: await listForUser(getDb(), user.id) });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  const name = body.name;
  if (!name) return NextResponse.json({ error: "invalid_input" }, { status: 400 });

  const db = getDb();
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`workspace-quota:${user.id}`}, 0))`);
    const limits = getLimits(await accountTier(tx as unknown as Db, user.id));
    const used = await accountWorkspaceCount(tx as unknown as Db, user.id);
    if (!canCreateWorkspace(used, limits)) {
      return quotaExceededResponse("workspace", used, limits.maxWorkspaces);
    }

    const ws = await createWorkspace(tx as unknown as Db, name, user.id);
    return NextResponse.json({ id: ws.id, name: ws.name });
  });
}
