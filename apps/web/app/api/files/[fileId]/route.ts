import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getStorage } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";

export const runtime = "nodejs";

/**
 * GET /api/files/:fileId
 *
 * Serve a file (stream from local storage).
 * Increments view count.
 *
 * Supports ?download=1 for force-download via Content-Disposition.
 */
export async function GET(req: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { fileId } = await params;
  const db = getDb();

  const [fileRecord] = await db
    .select()
    .from(schema.files)
    .where(eq(schema.files.id, fileId))
    .limit(1);

  if (!fileRecord) {
    return NextResponse.json({ error: "file not found" }, { status: 404 });
  }

  const storage = getStorage();
  const stream = storage.getStream(fileRecord.storageKey);

  // Increment view count asynchronously
  db.update(schema.files)
    .set({ viewCount: fileRecord.viewCount + 1 })
    .where(eq(schema.files.id, fileId))
    .catch(() => {});

  const url = new URL(req.url);
  const isDownload = url.searchParams.get("download") === "1";

  // Create a ReadableStream from the file stream
  const readableStream = new ReadableStream({
    start(controller) {
      stream.on("data", (chunk: string | Buffer) => controller.enqueue(chunk));
      stream.on("end", () => controller.close());
      stream.on("error", (err) => controller.error(err));
    },
  });

  return new NextResponse(readableStream, {
    headers: {
      "Content-Type": fileRecord.mimeType,
      "Content-Length": String(fileRecord.sizeBytes),
      ...(isDownload
        ? {
            "Content-Disposition": `attachment; filename="${encodeURIComponent(fileRecord.originalName)}"`,
          }
        : {
            "Content-Disposition": `inline; filename="${encodeURIComponent(fileRecord.originalName)}"`,
          }),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
