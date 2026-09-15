import { and, eq } from "drizzle-orm";
import { Readable } from "node:stream";
import { getDb, schema } from "@qr/db";
import {
  collectContentFileIds,
  getFileAccessTokenFromUrl,
  getStorage,
  qrAccessCookieName,
  verifyQrAccessToken,
} from "@qr/qr-core";
import { fileResponseHeaders } from "@/lib/file-response.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function notFound() {
  return Response.json({ error: "file not found" }, { status: 404 });
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ qrId: string; fileId: string }> },
) {
  const { qrId, fileId } = await params;
  if (!UUID.test(qrId) || !UUID.test(fileId)) return notFound();
  const db = getDb();
  const [qr] = await db
    .select()
    .from(schema.qrCodes)
    .where(eq(schema.qrCodes.id, qrId))
    .limit(1);

  if (
    !qr ||
    qr.status !== "active" ||
    (qr.expiresAt && qr.expiresAt <= new Date())
  ) {
    return notFound();
  }

  const referencedIds = new Set(collectContentFileIds(qr.content));
  const logoFileId =
    qr.design && typeof qr.design === "object"
      ? (qr.design as Record<string, unknown>).logoFileId
      : undefined;
  if (typeof logoFileId === "string") referencedIds.add(logoFileId);
  if (!referencedIds.has(fileId)) return notFound();

  const protectedQr = Boolean(qr.passwordHash && qr.passwordSalt);
  if (protectedQr) {
    const name = qrAccessCookieName(qrId);
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const token = req.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`))?.[1];
    if (!verifyQrAccessToken(token, qrId, qr.passwordHash!)) {
      return Response.json({ error: "password_required" }, {
        status: 401,
        headers: { "cache-control": "private, no-store" },
      });
    }
  }

  const [file] = await db
    .select()
    .from(schema.files)
    .where(
      and(
        eq(schema.files.id, fileId),
        eq(schema.files.workspaceId, qr.workspaceId),
      ),
    )
    .limit(1);
  if (!file) return notFound();
  if (file.expiresAt && file.expiresAt <= new Date()) {
    return Response.json({ error: "file has expired" }, {
      status: 410,
      headers: { "cache-control": "private, no-store" },
    });
  }

  const protectedFile = Boolean(file.passwordHash && file.passwordSalt);
  if (protectedFile && !getFileAccessTokenFromUrl(req.url, fileId)) {
    return Response.json(
      { error: "file is password protected", protected: true, fileId },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }

  const storage = getStorage();
  if (!(await storage.stat(file.storageKey))) return notFound();
  const stream = await storage.getStream(file.storageKey);
  const body = Readable.toWeb(stream) as unknown as ReadableStream<Uint8Array>;

  return new Response(body, {
    headers: fileResponseHeaders({
      mimeType: file.mimeType,
      originalName: file.originalName,
      sizeBytes: file.sizeBytes,
      cacheControl: protectedQr || protectedFile
        ? "private, no-store"
        : "public, max-age=300, must-revalidate",
    }),
  });
}
