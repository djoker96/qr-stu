export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

// Allows multipart framing and base64 JSON overhead while stopping clearly
// oversized bodies before the framework parses them into memory.
const MAX_UPLOAD_TRANSPORT_BYTES = 15 * 1024 * 1024;

export function isRequestBodyTooLarge(req: Request): boolean {
  const raw = req.headers.get("content-length");
  if (!raw) return false;
  const length = Number(raw);
  return Number.isFinite(length) && length > MAX_UPLOAD_TRANSPORT_BYTES;
}

export function isFileTooLarge(file: Pick<File, "size">): boolean {
  return file.size > MAX_UPLOAD_BYTES;
}
