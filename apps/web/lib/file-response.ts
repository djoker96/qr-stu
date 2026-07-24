const SAFE_INLINE_TYPES = new Set([
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
]);

export function fileResponseHeaders(input: {
  mimeType: string;
  originalName: string;
  sizeBytes: number;
  forceDownload?: boolean;
  cacheControl: string;
}): HeadersInit {
  const inline = !input.forceDownload && SAFE_INLINE_TYPES.has(input.mimeType.toLowerCase());
  return {
    "content-type": inline ? input.mimeType : "application/octet-stream",
    "content-length": String(input.sizeBytes),
    "content-disposition": `${inline ? "inline" : "attachment"}; filename="${encodeURIComponent(input.originalName)}"`,
    "cache-control": input.cacheControl,
    "content-security-policy": "sandbox; default-src 'none'; frame-ancestors 'none'",
    "x-content-type-options": "nosniff",
  };
}
