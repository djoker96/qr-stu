import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getStorage, getFileAccessTokenFromUrl } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { fileResponseHeaders } from "@/lib/file-response.ts";

export const runtime = "nodejs";

/**
 * GET /api/files/:fileId
 *
 * Serve a file (stream from local/S3 storage).
 * Enforces:
 *   - Expiry check → 410 Gone if expired
 *   - Password check → 401 if protected and no valid access token
 *   - View count increments (async, best-effort)
 *
 * Supports:
 *   ?download=1 → Content-Disposition: attachment
 *   ?token=...  → pre-verified access token (bypasses password)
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
  try {
    await requireMembership(user.id, fileRecord.workspaceId, "qr:read");
  } catch {
    return NextResponse.json({ error: "file not found" }, { status: 404 });
  }

  // ── Expiry check ──────────────────────────────────────────
  if (fileRecord.expiresAt && new Date(fileRecord.expiresAt) < new Date()) {
    return NextResponse.json({ error: "file has expired" }, { status: 410 });
  }

  // ── Password protection check ─────────────────────────────
  const isProtected = !!(fileRecord.passwordHash && fileRecord.passwordSalt);
  if (isProtected) {
    const hasAccess = getFileAccessTokenFromUrl(req.url, fileId);
    if (!hasAccess) {
      return NextResponse.json(
        { error: "file is password protected", protected: true, fileId },
        { status: 401 },
      );
    }
  }

  const storage = getStorage();
  const stream = await storage.getStream(fileRecord.storageKey);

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
    headers: fileResponseHeaders({
      mimeType: fileRecord.mimeType,
      originalName: fileRecord.originalName,
      sizeBytes: fileRecord.sizeBytes,
      forceDownload: isDownload,
      cacheControl: "private, no-store",
    }),
  });
}
