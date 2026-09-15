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
  const parsed = await req.json().catch(() => null);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  const body = parsed as { name?: unknown; logoUrl?: unknown };
  if (
    ("name" in body && (typeof body.name !== "string" || !body.name.trim())) ||
    ("logoUrl" in body && body.logoUrl !== null && typeof body.logoUrl !== "string")
  ) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  try {
    if (body.name !== undefined) {
      await requireMembership(user.id, id, "workspace:rename");
      await renameWorkspace(getDb(), id, body.name as string);
    }
    if (body.logoUrl !== undefined) {
      await requireMembership(user.id, id, "workspace:logo");
      await setLogo(getDb(), id, body.logoUrl as string | null);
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
