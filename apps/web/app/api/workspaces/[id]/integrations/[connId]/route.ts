import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { updateConnection, deleteConnection, testConnection } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { integrationErrorStatus, toPublicConnection } from "@/lib/integration/deps.ts";

export const runtime = "nodejs";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; connId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, connId } = await params;
  try { await requireMembership(user.id, id, "qr:write"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const body = (await req.json().catch(() => ({}))) as { label?: string; webhookUrl?: string; status?: string };

  try {
    const db = getDb();
    const patch: { label?: string; config?: Record<string, unknown>; status?: string } = {};
    if (body.label) patch.label = body.label;
    if (body.webhookUrl) patch.config = { webhookUrl: body.webhookUrl };
    if (body.status) patch.status = body.status;

    const conn = await updateConnection(db, id, connId, patch);
    return NextResponse.json({ connection: toPublicConnection(conn) });
  } catch (e) {
    const m = integrationErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string; connId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, connId } = await params;
  try { await requireMembership(user.id, id, "qr:write"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  try {
    const db = getDb();
    await deleteConnection(db, id, connId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const m = integrationErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string; connId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, connId } = await params;
  try { await requireMembership(user.id, id, "qr:write"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  if (action === "test") {
    try {
      const db = getDb();
      const result = await testConnection(db, id, connId);
      return NextResponse.json(result);
    } catch (e) {
      const m = integrationErrorStatus(e);
      if (m) return NextResponse.json({ error: m.error }, { status: m.status });
      throw e;
    }
  }

  return NextResponse.json({ error: "unknown action, use ?action=test" }, { status: 400 });
}
