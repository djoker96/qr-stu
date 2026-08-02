const DEFAULT_RETURN_TO = "/dashboard";

/** Chỉ cho phép đường dẫn nội bộ, tránh biến `next` thành open redirect. */
export function safeReturnTo(value: unknown, fallback = DEFAULT_RETURN_TO): string {
  if (
    typeof value !== "string" ||
    value.length > 2_048 ||
    /[\u0000-\u001f\u007f]/.test(value) ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return fallback;
  }
  return value;
}
