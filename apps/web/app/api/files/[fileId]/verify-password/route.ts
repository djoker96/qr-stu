import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { verifyFilePassword, createFileAccessToken } from "@qr/qr-core";

export const runtime = "nodejs";

/**
 * POST /api/files/:fileId/verify-password
 *
 * Verify a password for a protected file.
 * Body: { password: string }
 *
 * Returns 200 + { token } on success, 401 on failure.
 */
export async function POST(req: Request, { params }: { params: Promise<{ fileId: string }> }) {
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

  if (!fileRecord.passwordHash || !fileRecord.passwordSalt) {
    return NextResponse.json({ error: "file is not password protected" }, { status: 400 });
  }

  const body = (await req.json().catch(() => ({}))) as { password?: string };
  if (!body.password) {
    return NextResponse.json({ error: "password required" }, { status: 400 });
  }

  const isValid = verifyFilePassword(
    body.password,
    fileRecord.passwordHash,
    fileRecord.passwordSalt,
  );

  if (!isValid) {
    return NextResponse.json({ error: "incorrect password" }, { status: 401 });
  }

  // Generate a short-lived access token
  const token = createFileAccessToken(fileId);

  return NextResponse.json({
    success: true,
    token,
    downloadUrl: `/api/files/${fileId}?token=${token}`,
  });
}
