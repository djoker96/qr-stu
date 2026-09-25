import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema, type Db } from "@qr/db";
import { collectContentFileIds, getQr, updateQr, bulkDelete, toPublicQr, dispatchWebhookEvent, QrNotFoundError, ContentValidationError, validateHostedContent, validateQrDesign, type ContentFields, type UpdateQrInput } from "@qr/qr-core";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache, qrErrorStatus } from "@/lib/qr/deps.ts";

export const runtime = "nodejs";

type P = { params: Promise<{ id: string; qrId: string }> };

function parsePatch(body: unknown): UpdateQrInput {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ContentValidationError("body không hợp lệ");
  const value = body as Record<string, unknown>;
  const patch: UpdateQrInput = {};
  if ("name" in value) {
    if (typeof value.name !== "string" || !value.name.trim() || value.name.length > 200) throw new ContentValidationError("name không hợp lệ");
    patch.name = value.name.trim();
  }
  if ("description" in value) {
    if (value.description !== null && (typeof value.description !== "string" || value.description.length > 2_000)) throw new ContentValidationError("description không hợp lệ");
    patch.description = value.description as string | null;
  }
  if ("tags" in value) {
    if (!Array.isArray(value.tags) || value.tags.length > 20 || value.tags.some((tag) => typeof tag !== "string" || !tag.trim() || tag.length > 50)) throw new ContentValidationError("tags không hợp lệ");
    patch.tags = value.tags.map((tag) => (tag as string).trim());
  }
  if ("design" in value) {
    if (!value.design || typeof value.design !== "object" || Array.isArray(value.design)) throw new ContentValidationError("design không hợp lệ");
    validateQrDesign(value.design as Record<string, unknown>);
    patch.design = value.design as Record<string, unknown>;
  }
  if ("expiresAt" in value) {
    if (value.expiresAt === null || value.expiresAt === "") patch.expiresAt = null;
    else {
      const date = new Date(String(value.expiresAt));
      if (typeof value.expiresAt !== "string" || Number.isNaN(date.getTime())) throw new ContentValidationError("expiresAt không hợp lệ");
      patch.expiresAt = date;
    }
  }
  if ("scanLimit" in value) {
    if (value.scanLimit !== null && (!Number.isSafeInteger(value.scanLimit) || (value.scanLimit as number) < 1)) throw new ContentValidationError("scanLimit không hợp lệ");
    patch.scanLimit = value.scanLimit as number | null;
  }
  if ("fallbackUrl" in value) {
    if (value.fallbackUrl !== null) {
      if (typeof value.fallbackUrl !== "string") throw new ContentValidationError("fallbackUrl không hợp lệ");
      const url = URL.parse(value.fallbackUrl);
      if (!url || !["http:", "https:"].includes(url.protocol)) throw new ContentValidationError("fallbackUrl không hợp lệ");
    }
    patch.fallbackUrl = value.fallbackUrl as string | null;
  }
  if ("password" in value) {
    if (value.password !== null && (typeof value.password !== "string" || !value.password || value.password.length > 200)) throw new ContentValidationError("password không hợp lệ");
    patch.password = value.password as string | null;
  }
  return patch;
}

async function parseMenuContent(db: Db, workspaceId: string, qr: Awaited<ReturnType<typeof getQr>>, body: unknown): Promise<ContentFields | undefined> {
  if (!body || typeof body !== "object" || Array.isArray(body) || !("content" in body)) return undefined;
  const content = (body as Record<string, unknown>).content;
  if (qr.type !== "dynamic" || qr.contentType !== "menu" || !content || typeof content !== "object" || Array.isArray(content)) {
    throw new ContentValidationError("chỉ có thể sửa nội dung QR Menu động");
  }
  const fields = content as ContentFields;
  validateHostedContent("menu", fields);
  const fileIds = collectContentFileIds(fields);
  if (fileIds.length > 0) {
    const rows = await db
      .select({ id: schema.files.id })
      .from(schema.files)
      .where(and(eq(schema.files.workspaceId, workspaceId), inArray(schema.files.id, fileIds)));
    if (rows.length !== new Set(fileIds).size) throw new ContentValidationError("file nội dung không thuộc workspace");
  }
  return fields;
}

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
  const body = await req.json().catch(() => null);
  try {
    await requireMembership(user.id, id, "qr:write");
    const db = getDb();
    const qr = await getQr(db, id, qrId);
    const patch = parsePatch(body);
    const content = await parseMenuContent(db, id, qr, body);
    if (content) patch.content = content;
    await updateQr(db, getQrCache(), id, qrId, patch);
    // Fire webhook + audit async
    dispatchWebhookEvent(getDb(), "qr.updated", { qrId, workspaceId: id }).catch(() => {});
    recordAudit(getDb(), { workspaceId: id, actorUserId: user.id, action: "qr:update", targetType: "qr", targetId: qrId, metadata: { updates: Object.keys(body as object) } }).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (e) {
    const m = qrErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}

// DELETE is permanent; archiving uses the dedicated status endpoint.
export async function DELETE(_req: Request, { params }: P) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, qrId } = await params;
  try {
    await requireMembership(user.id, id, "qr:write");
    const r = await bulkDelete(getDb(), getQrCache(), id, [qrId]);
    if (r.affected === 0) throw new QrNotFoundError(qrId);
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
