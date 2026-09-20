/** Assets referenced by the public HTML renderers; never proxy private app APIs. */
export function isPublicContentPath(path: string): boolean {
  return path.startsWith("/p/") || path.startsWith("/api/public/qr/") ||
    path.startsWith("/icon/") || path.startsWith("/social/") ||
    ["/cover-default.png", "/avatar-default.png", "/pdf-default.png", "/pdf-open.js", "/favicon.ico"].includes(path);
}
