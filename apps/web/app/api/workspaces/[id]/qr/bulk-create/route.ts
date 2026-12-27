import { NextResponse } from "next/server";
import { publicQrOrigin } from "@/lib/urls";
import { getDb } from "@qr/db";
import {
  ContentValidationError,
  createDynamic,
  encodeContent,
  getQrQuota,
  getFolder,
  dispatchWebhookEvent,
} from "@qr/qr-core";
import { recordAudit } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getQrCache, qrErrorStatus } from "@/lib/qr/deps.ts";
import { featureGate } from "@/lib/plan-guard.ts";
import { validateWorkspaceDesign } from "@/lib/qr/workspace-files.ts";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const MAX_ROWS = 200;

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
    if (body.design) await validateWorkspaceDesign(id, body.design);

    // Quota upfront: chặn cả batch nếu vượt (không tạo dở dang).
    const { used, limit } = await getQrQuota(db, id);
    if (limit >= 0 && used + rows.length > limit) {
      return NextResponse.json(
        { error: "QuotaExceededError", limit, used, remaining: Math.max(0, limit - used) },
        { status: 402 },
      );
    }

    const cache = getQrCache();
    const redirectBaseUrl = publicQrOrigin().replace(/\/$/, "");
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
      await recordAudit(db, {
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
