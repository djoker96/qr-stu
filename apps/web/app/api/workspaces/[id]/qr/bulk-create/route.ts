import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import {
  ContentValidationError,
  createDynamic,
  encodeContent,
  getDynamicQuota,
  getQrQuota,
  getFolder,
  validateQrDesign,
  dispatchWebhookEvent,
} from "@qr/qr-core";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache, qrErrorStatus } from "@/lib/qr/deps.ts";
import { featureGate } from "@/lib/plan-guard.ts";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const MAX_ROWS = 200;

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

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as {
    rows?: { name?: string; url?: string }[];
    design?: Record<string, unknown>;
    folderId?: string;
    tags?: string[];
  };
  const rows = Array.isArray(body.rows) ? body.rows : [];
  if (rows.length === 0 || rows.length > MAX_ROWS) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  try {
    await requireMembership(user.id, id, "qr:write");
    const denied = await featureGate(id, "bulk_create");
    if (denied) return denied;
    const db = getDb();
    if (body.folderId) {
      if (!UUID.test(body.folderId)) throw new ContentValidationError("folderId không hợp lệ");
      if (!(await getFolder(db, body.folderId, id))) {
        throw new ContentValidationError("folder không thuộc workspace");
      }
    }
    if (body.design) {
      validateQrDesign(body.design);
      await assertWorkspaceFiles(id, body.design.logoFileId ? [body.design.logoFileId as string] : []);
    }

    // Quota upfront: chặn cả batch nếu vượt (không tạo dở dang). Kiểm cả tổng QR lẫn QR động.
    for (const quota of [await getQrQuota(db, id), await getDynamicQuota(db, id)]) {
      const { used, limit } = quota;
      if (limit >= 0 && used + rows.length > limit) {
        return NextResponse.json(
          { error: "QuotaExceededError", limit, used, remaining: Math.max(0, limit - used) },
          { status: 402 },
        );
      }
    }

    const cache = getQrCache();
    const redirectBaseUrl = (process.env.REDIRECT_BASE_URL || new URL(req.url).origin).replace(/\/$/, "");
    const results: {
      name: string;
      url: string;
      id?: string;
      slug?: string | null;
      qrData?: string;
      error?: string;
    }[] = [];

    // Tuần tự: mỗi QR 1 transaction commit trước hàng sau → slug unique an toàn.
    for (const [i, row] of rows.entries()) {
      const url = (row.url ?? "").trim();
      const name = (row.name ?? "").trim() || url || `QR ${i + 1}`;
      if (!url) {
        results.push({ name, url, error: "url trống" });
        continue;
      }
      try {
        const destination = encodeContent("url", { url });
        const qr = await createDynamic(db, cache, {
          workspaceId: id,
          name,
          destination,
          contentType: "url",
          content: { url },
          design: body.design,
          folderId: body.folderId,
          tags: body.tags,
        });
        results.push({
          name,
          url,
          id: qr.id,
          slug: qr.slug,
          qrData: `${redirectBaseUrl}/${qr.slug}`,
        });
        dispatchWebhookEvent(db, "qr.created", {
          qrId: qr.id,
          workspaceId: id,
          name,
          type: "dynamic",
          slug: qr.slug,
        }).catch(() => {});
      } catch (e) {
        const m = qrErrorStatus(e);
        results.push({ name, url, error: m?.error ?? (e instanceof Error ? e.message : "lỗi") });
      }
    }

    const created = results.filter((r) => r.id).length;
    const failed = results.length - created;
    if (created > 0) {
      recordAudit(db, {
        workspaceId: id,
        actorUserId: user.id,
        action: "qr:bulk_create",
        targetType: "qr",
        targetId: id,
        metadata: { count: created, failed },
      }).catch(() => {});
    }
    return NextResponse.json({ created, failed, results });
  } catch (e) {
    const m = qrErrorStatus(e);
    if (m) return NextResponse.json({ error: m.error }, { status: m.status });
    throw e;
  }
}
