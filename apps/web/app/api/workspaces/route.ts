import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { accountWorkspaceCount, canCreateWorkspace } from "@qr/billing-core";
import { createWorkspace, listForUser } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { planForUser, quotaExceededResponse } from "@/lib/plan-guard.ts";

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
  if (!body.name) return NextResponse.json({ error: "invalid_input" }, { status: 400 });

  const { limits } = await planForUser(user.id);
  const used = await accountWorkspaceCount(getDb(), user.id);
  if (!canCreateWorkspace(used, limits)) {
    return quotaExceededResponse("workspace", used, limits.maxWorkspaces);
  }

  const ws = await createWorkspace(getDb(), body.name, user.id);
  return NextResponse.json({ id: ws.id, name: ws.name });
}
