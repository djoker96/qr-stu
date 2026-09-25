import type { FileStorage, StoredFile } from "@qr/qr-core";

export async function replaceStoredFile<T>({
  storage,
  workspaceId,
  oldStorageKey,
  buffer,
  originalName,
  mimeType,
  persist,
}: {
  storage: FileStorage;
  workspaceId: string;
  oldStorageKey: string;
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  persist: (stored: StoredFile) => Promise<T>;
}): Promise<T> {
  const stored = await storage.upload(workspaceId, buffer, originalName, mimeType);
  let result: T;
  try {
    result = await persist(stored);
  } catch (error) {
    await storage.delete(stored.storageKey).catch(() => {});
    throw error;
  }
  await storage.delete(oldStorageKey).catch(() => {});
  return result;
}

export function checkPdfReplacement(buffer: Buffer, originalName: string, mimeType: string): string | null {
  if (!/\.pdf$/i.test(originalName) || mimeType.toLowerCase() !== "application/pdf") {
    return "chỉ chấp nhận tệp PDF";
  }
  return buffer.subarray(0, 5).toString("ascii") === "%PDF-" ? null : "file không phải PDF hợp lệ";
}
