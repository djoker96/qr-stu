import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { getStorage, hashQrPassword } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import {
  MAX_UPLOAD_BYTES,
  isFileTooLarge,
  isRequestBodyTooLarge,
} from "@/lib/upload-limits.ts";
import { checkSvgUpload } from "@/lib/svg-upload.ts";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * POST /api/workspaces/:id/files
 *
 * Upload a file for File QR (8L).
 *
 * Accepts multipart/form-data with fields:
 *   - file (required)
 *   - password (optional)
 *   - expiresIn (optional, e.g. "24h", "7d", "30d")
 *
 * Or JSON body:
 *   - name, data (base64), mime, password, expiresIn
 *
 * Returns the file record including id and serve URL.
 */
function parseExpiresIn(value: string): Date | null {
  const match = value.match(/^(\d+)\s*(h|d|m)$/);
  if (!match) return null;
  const num = parseInt(match[1] ?? "0", 10);
  const unit = match[2] ?? "h";
  const ms = unit === "h" ? num * 3600000 : unit === "d" ? num * 86400000 : num * 60000;
  return new Date(Date.now() + ms);
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;

  try {
    await requireMembership(user.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (isRequestBodyTooLarge(req)) {
    return NextResponse.json({ error: "request body exceeds upload limit" }, { status: 413 });
  }

  const contentType = req.headers.get("content-type") ?? "";
  let buffer: Buffer;
  let originalName: string;
  let mimeType: string;
  let password: string | undefined;
  let expiresAt: Date | undefined;

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "file field required" }, { status: 400 });
    }
    if (isFileTooLarge(file)) {
      return NextResponse.json({ error: "file exceeds 10MB limit" }, { status: 413 });
    }
    const arrBuf = await file.arrayBuffer();
    buffer = Buffer.from(arrBuf);
    originalName = file.name;
    mimeType = file.type || "application/octet-stream";

    const pw = formData.get("password");
    if (pw && typeof pw === "string") password = pw;

    const exp = formData.get("expiresIn");
    if (exp && typeof exp === "string") {
      expiresAt = parseExpiresIn(exp) ?? undefined;
    }

    const expAt = formData.get("expiresAt");
    if (expAt && typeof expAt === "string" && !expiresAt) {
      const d = new Date(expAt);
      if (!isNaN(d.getTime())) expiresAt = d;
    }
  } else {
    // Fallback: JSON with base64
    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      mime?: string;
      data?: string;
      password?: string;
      expiresIn?: string;
      expiresAt?: string;
    };
    if (!body.data || !body.name) {
      return NextResponse.json({ error: "name and data (base64) required" }, { status: 400 });
    }
    buffer = Buffer.from(body.data, "base64");
    originalName = body.name;
    mimeType = body.mime || "application/octet-stream";
    password = body.password;

    if (body.expiresIn) {
      expiresAt = parseExpiresIn(body.expiresIn) ?? undefined;
    }
    if (body.expiresAt && !expiresAt) {
      const d = new Date(body.expiresAt);
      if (!isNaN(d.getTime())) expiresAt = d;
    }
  }

  // 10MB limit
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: `file exceeds 10MB limit (${(buffer.length / 1024 / 1024).toFixed(1)}MB)` }, { status: 413 });
  }

  // mimeType tới đây vẫn là chuỗi client tự khai — chỉ tin sau khi sniff nội dung.
  const svgCheck = checkSvgUpload(buffer, originalName, mimeType);
  if (!svgCheck.ok) {
    return NextResponse.json({ error: svgCheck.error }, { status: 400 });
  }
  mimeType = svgCheck.mimeType;

  const storage = getStorage();
  const stored = await storage.upload(id, buffer, originalName, mimeType);

  const db = getDb();

  // Hash password if provided
  const passwordHash = password ? hashQrPassword(password) : null;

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
      passwordHash: passwordHash?.hash ?? null,
      passwordSalt: passwordHash?.salt ?? null,
      expiresAt: expiresAt ?? null,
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
      hasPassword: !!password,
      expiresAt: expiresAt?.toISOString() ?? null,
    },
  });
}
