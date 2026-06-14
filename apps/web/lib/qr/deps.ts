import { NoopCacheSync, type CacheSync } from "@qr/qr-core";

// Cache edge: Noop ở MVP (KV thật = 8F deploy concern, như CacheSync redirect).
// TODO: impl CfKvCacheSync gọi CF KV REST API khi nối edge thật.
export function getQrCache(): CacheSync {
  return new NoopCacheSync();
}

// Map lỗi domain qr-core → HTTP status.
export function qrErrorStatus(e: unknown): { status: number; error: string } | null {
  if (!(e instanceof Error)) return null;
  switch (e.name) {
    case "QrNotFoundError":
      return { status: 404, error: e.name };
    case "QuotaExceededError":
      return { status: 402, error: e.name }; // Payment Required — nâng gói
    case "ContentValidationError":
    case "UnsupportedContentTypeError":
    case "SlugCollisionError":
      return { status: 400, error: e.name };
    case "MembershipError":
    case "NotMemberError":
    case "ForbiddenError":
      return { status: 403, error: e.name };
    default:
      return null;
  }
}
