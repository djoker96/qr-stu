import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { ContentValidationError, validateQrDesign } from "@qr/qr-core";
import { MAX_SVG_LOGO_BYTES } from "../svg-upload.ts";
import { QR_IMAGE_LIMITS, QR_IMAGE_TYPES } from "../qr-artwork.ts";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function assertWorkspaceFiles(workspaceId: string, fileIds: string[]) {
  const uniqueIds = [...new Set(fileIds)];
  if (!uniqueIds.length) return [];
  if (uniqueIds.some((id) => !UUID.test(id))) throw new ContentValidationError("fileId không hợp lệ");
  const { id, mimeType, sizeBytes, expiresAt, passwordHash } = schema.files;
  const files = await getDb()
    .select({ id, mimeType, sizeBytes, expiresAt, passwordHash })
    .from(schema.files)
    .where(and(eq(schema.files.workspaceId, workspaceId), inArray(id, uniqueIds)));
  if (files.length !== uniqueIds.length) throw new ContentValidationError("file không thuộc workspace");
  return files;
}

export async function validateWorkspaceDesign(workspaceId: string, design: Record<string, unknown>) {
  validateQrDesign(design);
  const ids = [design.logoFileId, design.backgroundFileId].filter((id): id is string => !!id);
  const files = await assertWorkspaceFiles(workspaceId, ids);
  for (const file of files) {
    const kind = file.id === design.backgroundFileId?.toLowerCase() ? "background" : "logo";
    const limit = file.mimeType === "image/svg+xml" ? MAX_SVG_LOGO_BYTES : QR_IMAGE_LIMITS[kind];
    // Uploaded SVG backgrounds are rasterized by the picker before saving.
    if ((kind === "background" && file.mimeType === "image/svg+xml") || !QR_IMAGE_TYPES.includes(file.mimeType) ||
      file.sizeBytes < 1 || file.sizeBytes > limit || file.passwordHash ||
      (file.expiresAt && file.expiresAt.getTime() <= Date.now())) {
      throw new ContentValidationError("Tệp ảnh thiết kế không hợp lệ hoặc đã hết hạn");
    }
  }
}
