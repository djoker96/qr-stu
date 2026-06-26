import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { getStorage } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * POST /api/workspaces/:id/files
 *
 * Upload a file for File QR (8L).
 *
 * Accepts multipart/form-data with field "file".
 * Returns the file record including id and serve URL.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;

  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") ?? "";
  let buffer: Buffer;
  let originalName: string;
  let mimeType: string;

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "file field required" }, { status: 400 });
    }
    const arrBuf = await file.arrayBuffer();
    buffer = Buffer.from(arrBuf);
    originalName = file.name;
    mimeType = file.type || "application/octet-stream";
  } else {
    // Fallback: JSON with base64
    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      mime?: string;
      data?: string;
    };
    if (!body.data || !body.name) {
      return NextResponse.json({ error: "name and data (base64) required" }, { status: 400 });
    }
    buffer = Buffer.from(body.data, "base64");
    originalName = body.name;
    mimeType = body.mime || "application/octet-stream";
  }

  // 10MB limit
  const MAX_BYTES = 10 * 1024 * 1024;
  if (buffer.length > MAX_BYTES) {
    return NextResponse.json({ error: `file exceeds 10MB limit (${(buffer.length / 1024 / 1024).toFixed(1)}MB)` }, { status: 413 });
  }

  const storage = getStorage();
  const stored = await storage.upload(id, buffer, originalName, mimeType);

  const db = getDb();

  // Save to files table (import schema inline to avoid ESM issues)
  const { schema } = await import("@qr/db");
  const [fileRecord] = await db
    .insert(schema.files)
    .values({
      workspaceId: id,
      originalName,
      mimeType,
      sizeBytes: buffer.length,
      storageKey: stored.storageKey,
    })
    .returning();
  if (!fileRecord) {
    return NextResponse.json({ error: "failed to create file record" }, { status: 500 });
  }

  return NextResponse.json({
    file: {
      id: fileRecord.id,
      originalName,
      mimeType,
      sizeBytes: buffer.length,
      downloadUrl: `/api/files/${fileRecord.id}`,
    },
  });
}
