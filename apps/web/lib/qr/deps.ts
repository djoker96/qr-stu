import { createCacheSyncFromEnv, type CacheSync } from "@qr/qr-core";

export function getQrCache(): CacheSync {
  return createCacheSyncFromEnv();
}

// Map lỗi domain qr-core → HTTP status.
export function qrErrorStatus(e: unknown): { status: number; error: string } | null {
  if (!(e instanceof Error)) return null;
  switch (e.name) {
    case "QrNotFoundError":
      return { status: 404, error: e.name };
    case "QuotaExceededError":
    case "ContentTypeNotAvailableError":
    case "PlanFeatureError":
      return { status: 402, error: e.name }; // Payment Required — nâng gói
    case "ContentValidationError":
    case "UnsupportedContentTypeError":
    case "SlugCollisionError":
      return { status: 400, error: e.name };
    case "MembershipError":
    case "QrTakenDownError":
    case "NotMemberError":
    case "ForbiddenError":
      return { status: 403, error: e.name };
    default:
      return null;
  }
}
