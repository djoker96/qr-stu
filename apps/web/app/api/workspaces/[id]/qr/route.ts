import { publicQrOrigin } from "@/lib/urls";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getDb } from "@qr/db";
import {
  collectContentFileIds,
  ContentValidationError,
  createStatic,
  createDynamic,
  encodeContent,
  getFolder,
  isHostedContentType,
  validateHostedContent,
  listQr,
  toPublicQr,
  dispatchWebhookEvent,
  type CachedRule,
} from "@qr/qr-core";
import { isRedirectUrl } from "@qr/qr-core/route-matching";
import { parseQrAccess } from "@/lib/qr/access-options.ts";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache, qrErrorStatus } from "@/lib/qr/deps.ts";
import { assertWorkspaceFiles, validateWorkspaceDesign } from "@/lib/qr/workspace-files.ts";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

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
    rules?: CachedRule[];
    design?: Record<string, unknown>;
    folderId?: string;
  };
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const mode = body.mode ?? (body.contentType === "wifi" ? "static" : body.contentType ? "dynamic" : undefined);
  if (!body.name || (mode !== "dynamic" && mode !== "static")) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    await requireMembership(user.id, id, "qr:write");
    if (body.folderId) {
      if (!UUID.test(body.folderId)) throw new ContentValidationError("folderId không hợp lệ");
      if (!(await getFolder(getDb(), body.folderId, id))) {
        throw new ContentValidationError("folder không thuộc workspace");
      }
    }
    if (body.design) await validateWorkspaceDesign(id, body.design);
    const access = parseQrAccess(body, "create");
    if (mode === "static") {
      if (Object.keys(access).length || body.rules !== undefined) throw new ContentValidationError("Tuỳ chọn chỉ áp dụng cho QR động");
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
    if (destination !== undefined && !isRedirectUrl(destination)) throw new ContentValidationError("URL đích không hợp lệ");
    if (!destination && body.contentType && body.content) {
      if (isHostedContentType(body.contentType)) {
        validateHostedContent(body.contentType, body.content);
        const fileIds = collectContentFileIds(body.content);
        await assertWorkspaceFiles(id, fileIds);
        qrId = randomUUID();
        const appUrl = publicQrOrigin();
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
      ...access,
      rules: body.rules,
    });
    // Fire webhook + audit async
    dispatchWebhookEvent(getDb(), "qr.created", { qrId: qr.id, workspaceId: id, name: body.name, type: "dynamic", slug: qr.slug }).catch(() => {});
    recordAudit(getDb(), { workspaceId: id, actorUserId: user.id, action: "qr:create", targetType: "qr", targetId: qr.id, metadata: { name: body.name, type: "dynamic" } }).catch(() => {});
    const redirectBaseUrl = publicQrOrigin().replace(/\/$/, "");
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
