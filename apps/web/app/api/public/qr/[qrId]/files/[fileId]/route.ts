import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { collectContentFileIds, getStorage } from "@qr/qr-core";
import { fileResponseHeaders } from "@/lib/file-response.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function notFound() {
  return Response.json({ error: "file not found" }, { status: 404 });
}

export async function GET(
  _req: Request,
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
  if (!file || (file.expiresAt && file.expiresAt <= new Date()))
    return notFound();

  const storage = getStorage();
  if (!(await storage.stat(file.storageKey))) return notFound();
  const stream = await storage.getStream(file.storageKey);
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      stream.on("data", (chunk: string | Buffer) => {
        controller.enqueue(
          typeof chunk === "string" ? Buffer.from(chunk) : chunk,
        );
      });
      stream.on("end", () => controller.close());
      stream.on("error", (error) => controller.error(error));
    },
    cancel() {
      stream.destroy();
    },
  });

  return new Response(body, {
    headers: fileResponseHeaders({
      mimeType: file.mimeType,
      originalName: file.originalName,
      sizeBytes: file.sizeBytes,
      cacheControl: "public, max-age=31536000, immutable",
    }),
  });
}
