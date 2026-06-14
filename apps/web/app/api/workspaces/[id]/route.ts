import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { renameWorkspace, setLogo, deleteWorkspace } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { workspaceErrorStatus } from "@/lib/workspace/deps.ts";

export const runtime = "nodejs";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { name?: string; logoUrl?: string | null };
  try {
    if (body.name !== undefined) {
      await requireMembership(user.id, id, "workspace:rename");
      await renameWorkspace(getDb(), id, body.name);
    }
    if (body.logoUrl !== undefined) {
      await requireMembership(user.id, id, "workspace:logo");
      await setLogo(getDb(), id, body.logoUrl);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    const mapped = workspaceErrorStatus(e);
    if (mapped) return NextResponse.json({ error: mapped.error }, { status: mapped.status });
    throw e;
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  try {
    await requireMembership(user.id, id, "workspace:delete");
    await deleteWorkspace(getDb(), id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const mapped = workspaceErrorStatus(e);
    if (mapped) return NextResponse.json({ error: mapped.error }, { status: mapped.status });
    throw e;
  }
}
