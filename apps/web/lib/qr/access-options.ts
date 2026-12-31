import { ContentValidationError, type CreateDynamicInput, type UpdateQrInput } from "@qr/qr-core";
import { isRedirectUrl } from "@qr/qr-core/route-matching";

// Keep the existing date-only expiry format. Times always include a UTC offset.
const timestamp = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

function readDate(field: "startsAt" | "expiresAt", value: unknown): Date {
  const legacyDate = field === "expiresAt" && typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (typeof value !== "string" || (!legacyDate && !timestamp.test(value))) {
    throw new ContentValidationError(`${field} không hợp lệ`);
  }
  const date = new Date(value);
  // Date normalizes overflow (e.g. February 31) instead of rejecting it.
  const day = value.slice(0, 10);
  const calendar = new Date(day);
  if (!Number.isFinite(date.getTime()) || !Number.isFinite(calendar.getTime()) || !calendar.toISOString().startsWith(day)) {
    throw new ContentValidationError(`${field} không hợp lệ`);
  }
  return date;
}

type AccessKey = "startsAt" | "expiresAt" | "scanLimit" | "fallbackUrl" | "password";
type Body = Record<string, unknown>;

export function parseQrAccess(body: Body, mode: "create"): Pick<CreateDynamicInput, AccessKey>;
export function parseQrAccess(body: Body, mode: "edit"): Pick<UpdateQrInput, AccessKey>;
export function parseQrAccess(body: Body, mode: "create" | "edit") {
  const result: Pick<UpdateQrInput, AccessKey> = {};
  for (const field of ["startsAt", "expiresAt"] as const) {
    if (!(field in body)) continue;
    const value = body[field];
    result[field] = mode === "edit" && (value === null || value === "") ? null : readDate(field, value);
  }
  if (mode === "create" && result.expiresAt && result.expiresAt.getTime() <= Date.now()) {
    throw new ContentValidationError("Thời điểm hết hạn đã qua");
  }
  if ("scanLimit" in body) {
    const limit = body.scanLimit;
    if (mode === "edit" && limit === null) result.scanLimit = null;
    else if (typeof limit === "number" && Number.isInteger(limit) && limit >= 1 && limit <= 2_147_483_647) result.scanLimit = limit;
    else throw new ContentValidationError("scanLimit không hợp lệ");
  }
  if ("fallbackUrl" in body) {
    const url = body.fallbackUrl;
    if (mode === "edit" && url === null) result.fallbackUrl = null;
    else if (isRedirectUrl(url)) result.fallbackUrl = url;
    else throw new ContentValidationError("fallbackUrl không hợp lệ");
  }
  if ("password" in body) {
    const password = body.password;
    if (mode === "edit" && password === null) result.password = null;
    else if (typeof password === "string" && password.trim() && password.length <= 200) result.password = password;
    else throw new ContentValidationError("password không hợp lệ");
  }
  return result;
}
