import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getStorage } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import {
  MAX_UPLOAD_BYTES,
  isFileTooLarge,
  isRequestBodyTooLarge,
} from "@/lib/upload-limits.ts";
import { checkImageUpload } from "@/lib/qr-artwork.ts";
import { checkPdfReplacement, replaceStoredFile } from "@/lib/file-replacement.ts";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * PATCH /api/workspaces/:id/files/:fileId
 *
 * Replace a file's content while keeping the same file ID.
 * Accepts multipart/form-data with field "file".
 *
 * Useful for updating QR-linked files without regenerating the QR code.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, fileId } = await params;

  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (isRequestBodyTooLarge(req)) {
    return NextResponse.json({ error: "request body exceeds upload limit" }, { status: 413 });
  }

  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    return NextResponse.json({ error: "multipart/form-data required" }, { status: 400 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "file field required" }, { status: 400 });
  }

  if (isFileTooLarge(file)) {
    return NextResponse.json({ error: "file exceeds 10MB limit" }, { status: 413 });
  }

  const arrBuf = await file.arrayBuffer();
  const buffer = Buffer.from(arrBuf);

  // 10MB limit
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: `file exceeds 10MB limit (${(buffer.length / 1024 / 1024).toFixed(1)}MB)` }, { status: 413 });
  }

  const db = getDb();

  // Verify file exists and belongs to this workspace
  const [existing] = await db
    .select()
    .from(schema.files)
    .where(eq(schema.files.id, fileId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "file not found" }, { status: 404 });
  }

  if (existing.workspaceId !== id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  // file.type do client khai. PDF đang được thay phải có cả tên, MIME và magic bytes đúng.
  let mimeType = file.type || "application/octet-stream";
  if (existing.mimeType === "application/pdf" || /\.pdf$/i.test(existing.originalName)) {
    const pdfError = checkPdfReplacement(buffer, file.name, mimeType);
    if (pdfError) return NextResponse.json({ error: pdfError }, { status: 400 });
    mimeType = "application/pdf";
  } else {
    const imageCheck = checkImageUpload(buffer, file.name, mimeType);
    if (!imageCheck.ok) return NextResponse.json({ error: imageCheck.error }, { status: 400 });
    mimeType = imageCheck.mimeType;
  }

  const storage = getStorage();
  const updated = await replaceStoredFile({
    storage,
    workspaceId: id,
    oldStorageKey: existing.storageKey,
    buffer,
    originalName: file.name,
    mimeType,
    persist: async (stored) => {
      const [record] = await db
        .update(schema.files)
        .set({
          originalName: file.name,
          mimeType,
          sizeBytes: buffer.length,
          storageKey: stored.storageKey,
        })
        .where(eq(schema.files.id, fileId))
        .returning();
      if (!record) throw new Error("failed to update file record");
      return record;
    },
  });

  return NextResponse.json({
    file: {
      id: updated.id,
      originalName: updated.originalName,
      mimeType: updated.mimeType,
      sizeBytes: updated.sizeBytes,
      downloadUrl: `/api/files/${updated.id}`,
    },
  });
}
