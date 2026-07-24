import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import {
  collectContentFileIds,
  ContentValidationError,
  createStatic,
  createDynamic,
  encodeContent,
  getFolder,
  validateQrDesign,
  isHostedContentType,
  validateHostedContent,
  listQr,
  toPublicQr,
  dispatchWebhookEvent,
} from "@qr/qr-core";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache, qrErrorStatus } from "@/lib/qr/deps.ts";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

async function assertWorkspaceFiles(workspaceId: string, fileIds: string[]): Promise<void> {
  const uniqueIds = [...new Set(fileIds)];
  if (uniqueIds.length === 0) return;
  if (uniqueIds.some((fileId) => !UUID.test(fileId))) {
    throw new ContentValidationError("fileId không hợp lệ");
  }
  const files = await getDb()
    .select({ id: schema.files.id })
    .from(schema.files)
    .where(and(eq(schema.files.workspaceId, workspaceId), inArray(schema.files.id, uniqueIds)));
  if (files.length !== uniqueIds.length) throw new ContentValidationError("file không thuộc workspace");
}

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
    design?: Record<string, unknown>;
    folderId?: string;
  };
  const mode = body.mode ?? (body.contentType === "wifi" ? "static" : body.contentType ? "dynamic" : undefined);
  if (!body.name || !mode) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    await requireMembership(user.id, id, "qr:write");
    if (body.folderId) {
      if (!UUID.test(body.folderId)) throw new ContentValidationError("folderId không hợp lệ");
      if (!(await getFolder(getDb(), body.folderId, id))) {
        throw new ContentValidationError("folder không thuộc workspace");
      }
    }
    if (body.design) {
      validateQrDesign(body.design);
      await assertWorkspaceFiles(id, body.design.logoFileId ? [body.design.logoFileId] : []);
    }
    if (mode === "static") {
      if (!body.contentType || !body.content) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
      const qr = await createStatic(getDb(), {
        workspaceId: id,
        name: body.name,
        contentType: body.contentType,
        content: body.content,
        tags: body.tags,
        design: body.design,
        folderId: body.folderId,
      });
      // Fire webhook + audit async
      dispatchWebhookEvent(getDb(), "qr.created", { qrId: qr.id, workspaceId: id, name: body.name, type: "static" }).catch(() => {});
      recordAudit(getDb(), { workspaceId: id, actorUserId: user.id, action: "qr:create", targetType: "qr", targetId: qr.id, metadata: { name: body.name, type: "static" } }).catch(() => {});
      return NextResponse.json({
        id: qr.id,
        qrData: encodeContent(body.contentType, body.content),
      });
    }
    let qrId: string | undefined;
    let destination = body.destination;
    if (!destination && body.contentType && body.content) {
      if (isHostedContentType(body.contentType)) {
        validateHostedContent(body.contentType, body.content);
        const fileIds = collectContentFileIds(body.content);
        await assertWorkspaceFiles(id, fileIds);
        qrId = randomUUID();
        const appUrl = (process.env.PUBLIC_APP_URL || new URL(req.url).origin).replace(/\/$/, "");
        destination = `${appUrl}/p/${qrId}`;
      } else {
        destination = encodeContent(body.contentType, body.content);
      }
    }
    if (!destination) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
    const qr = await createDynamic(getDb(), getQrCache(), {
      id: qrId,
      workspaceId: id,
      name: body.name,
      destination,
      contentType: body.contentType,
      content: body.content,
      tags: body.tags,
      design: body.design,
      folderId: body.folderId,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
      scanLimit: body.scanLimit,
      password: body.password,
      fallbackUrl: body.fallbackUrl,
    });
    // Fire webhook + audit async
    dispatchWebhookEvent(getDb(), "qr.created", { qrId: qr.id, workspaceId: id, name: body.name, type: "dynamic", slug: qr.slug }).catch(() => {});
    recordAudit(getDb(), { workspaceId: id, actorUserId: user.id, action: "qr:create", targetType: "qr", targetId: qr.id, metadata: { name: body.name, type: "dynamic" } }).catch(() => {});
    const redirectBaseUrl = (process.env.REDIRECT_BASE_URL || new URL(req.url).origin).replace(/\/$/, "");
    return NextResponse.json({
      id: qr.id,
      slug: qr.slug,
      qrData: `${redirectBaseUrl}/${qr.slug}`,
    });
  } catch (e) {
    const m = qrErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
