import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { createStatic, createDynamic, listQr, toPublicQr, dispatchWebhookEvent } from "@qr/qr-core";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache, qrErrorStatus } from "@/lib/qr/deps.ts";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  try {
    await requireMembership(user.id, id, "qr:read");
    const u = new URL(req.url);
    const result = await listQr(getDb(), id, {
      search: u.searchParams.get("search") ?? undefined,
      type: (u.searchParams.get("type") as "static" | "dynamic") ?? undefined,
      status: (u.searchParams.get("status") as never) ?? undefined,
      tag: u.searchParams.get("tag") ?? undefined,
      dateFrom: u.searchParams.get("dateFrom") ? new Date(u.searchParams.get("dateFrom")!) : undefined,
      dateTo: u.searchParams.get("dateTo") ? new Date(u.searchParams.get("dateTo")!) : undefined,
      sort: (u.searchParams.get("sort") as never) ?? undefined,
      order: (u.searchParams.get("order") as "asc" | "desc") ?? undefined,
      page: u.searchParams.get("page") ? Number(u.searchParams.get("page")) : undefined,
    });
    return NextResponse.json({ ...result, items: result.items.map(toPublicQr) });
  } catch (e) {
    const m = qrErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as {
    mode?: "static" | "dynamic";
    name?: string;
    contentType?: string;
    content?: Record<string, unknown>;
    destination?: string;
    tags?: string[];
    expiresAt?: string;
    scanLimit?: number;
    password?: string;
    fallbackUrl?: string;
  };
  if (!body.name || !body.mode) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    await requireMembership(user.id, id, "qr:write");
    if (body.mode === "static") {
      if (!body.contentType || !body.content) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
      const qr = await createStatic(getDb(), {
        workspaceId: id,
        name: body.name,
        contentType: body.contentType,
        content: body.content,
        tags: body.tags,
      });
      // Fire webhook + audit async
      dispatchWebhookEvent(getDb(), "qr.created", { qrId: qr.id, workspaceId: id, name: body.name, type: "static" }).catch(() => {});
      recordAudit(getDb(), { workspaceId: id, actorUserId: user.id, action: "qr:create", targetType: "qr", targetId: qr.id, metadata: { name: body.name, type: "static" } }).catch(() => {});
      return NextResponse.json({ id: qr.id });
    }
    if (!body.destination) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
    const qr = await createDynamic(getDb(), getQrCache(), {
      workspaceId: id,
      name: body.name,
      destination: body.destination,
      tags: body.tags,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
      scanLimit: body.scanLimit,
      password: body.password,
      fallbackUrl: body.fallbackUrl,
    });
    // Fire webhook + audit async
    dispatchWebhookEvent(getDb(), "qr.created", { qrId: qr.id, workspaceId: id, name: body.name, type: "dynamic", slug: qr.slug }).catch(() => {});
    recordAudit(getDb(), { workspaceId: id, actorUserId: user.id, action: "qr:create", targetType: "qr", targetId: qr.id, metadata: { name: body.name, type: "dynamic" } }).catch(() => {});
    return NextResponse.json({ id: qr.id, slug: qr.slug });
  } catch (e) {
    const m = qrErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
