import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { getQr, updateQr, bulkDelete, toPublicQr, dispatchWebhookEvent } from "@qr/qr-core";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache, qrErrorStatus } from "@/lib/qr/deps.ts";

export const runtime = "nodejs";

type P = { params: Promise<{ id: string; qrId: string }> };

export async function GET(_req: Request, { params }: P) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, qrId } = await params;
  try {
    await requireMembership(user.id, id, "qr:read");
    return NextResponse.json(toPublicQr(await getQr(getDb(), id, qrId)));
  } catch (e) {
    const m = qrErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

export async function PATCH(req: Request, { params }: P) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, qrId } = await params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    await requireMembership(user.id, id, "qr:write");
    await updateQr(getDb(), id, qrId, {
      name: body.name as string | undefined,
      description: body.description as string | undefined,
      tags: body.tags as string[] | undefined,
      design: body.design as Record<string, unknown> | undefined,
      expiresAt: body.expiresAt ? new Date(body.expiresAt as string) : undefined,
      scanLimit: body.scanLimit as number | undefined,
      fallbackUrl: body.fallbackUrl as string | undefined,
      password: body.password as string | null | undefined,
    });
    // Fire webhook + audit async
    dispatchWebhookEvent(getDb(), "qr.updated", { qrId, workspaceId: id }).catch(() => {});
    recordAudit(getDb(), { workspaceId: id, actorUserId: user.id, action: "qr:update", targetType: "qr", targetId: qrId, metadata: { updates: Object.keys(body) } }).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (e) {
    const m = qrErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

// DELETE = bulkDelete 1 phần tử (dynamic→archive, static/draft→hard-delete).
export async function DELETE(_req: Request, { params }: P) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, qrId } = await params;
  try {
    await requireMembership(user.id, id, "qr:write");
    const r = await bulkDelete(getDb(), getQrCache(), id, [qrId]);
    // Fire webhook + audit async
    dispatchWebhookEvent(getDb(), "qr.deleted", { qrId, workspaceId: id }).catch(() => {});
    recordAudit(getDb(), { workspaceId: id, actorUserId: user.id, action: "qr:delete", targetType: "qr", targetId: qrId }).catch(() => {});
    return NextResponse.json(r);
  } catch (e) {
    const m = qrErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
