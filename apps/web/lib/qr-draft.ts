export const QR_DRAFT_STORAGE_KEY = "qrstudio:home-wizard:v1";
export const QR_DRAFT_VERSION = 1;
export const QR_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const QR_DRAFT_MAX_BYTES = 1024 * 1024;

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Draft chỉ phục vụ resume trên cùng thiết bị. Không ghi secret vào storage,
 * kể cả khi caller truyền thẳng WizardState vào đây.
 */
function safeState(value: unknown): RecordValue | null {
  if (!isRecord(value)) return null;
  const state = structuredClone(value) as RecordValue;
  const advanced = isRecord(state.advanced) ? state.advanced : undefined;
  if (advanced) {
    advanced.password = "";
  }
  const contents = isRecord(state.contents) ? state.contents : undefined;
  const wifi = contents && isRecord(contents.wifi) ? contents.wifi : undefined;
  if (wifi) {
    wifi.password = "";
    wifi.identity = "";
    wifi.anonymousIdentity = "";
  }
  return state;
}

/** Validate again at the handoff boundary; preserve the original draft expiry. */
export function sanitizeQrDraft(raw: unknown, now = Date.now()): string | null {
  if (typeof raw !== "string" || new TextEncoder().encode(raw).byteLength > QR_DRAFT_MAX_BYTES) return null;
  try {
    const draft: unknown = JSON.parse(raw);
    if (!isRecord(draft) || draft.version !== QR_DRAFT_VERSION ||
      typeof draft.updatedAt !== "number" || typeof draft.expiresAt !== "number" ||
      !Number.isFinite(draft.updatedAt) || !Number.isFinite(draft.expiresAt) ||
      draft.updatedAt > now || draft.expiresAt <= now || draft.expiresAt > draft.updatedAt + QR_DRAFT_TTL_MS) return null;
    const state = safeState(draft.state);
    return state ? JSON.stringify({ version: QR_DRAFT_VERSION, updatedAt: draft.updatedAt, expiresAt: draft.expiresAt, state }) : null;
  } catch { return null; }
}

export function saveQrDraft(value: unknown, now = Date.now()): boolean {
  if (typeof window === "undefined") return false;
  try {
    const state = safeState(value);
    if (!state) return false;
    const payload = JSON.stringify({
      version: QR_DRAFT_VERSION,
      updatedAt: now,
      expiresAt: now + QR_DRAFT_TTL_MS,
      state,
    });
    if (new TextEncoder().encode(payload).byteLength > QR_DRAFT_MAX_BYTES) return false;
    window.localStorage.setItem(QR_DRAFT_STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function readQrDraft(now = Date.now()): RecordValue | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(QR_DRAFT_STORAGE_KEY);
    if (!raw || new TextEncoder().encode(raw).byteLength > QR_DRAFT_MAX_BYTES) return null;
    const payload: unknown = JSON.parse(raw);
    if (!isRecord(payload) || payload.version !== QR_DRAFT_VERSION) return null;
    if (typeof payload.updatedAt !== "number" || typeof payload.expiresAt !== "number") return null;
    if (!Number.isFinite(payload.updatedAt) || !Number.isFinite(payload.expiresAt) || payload.expiresAt <= now) {
      window.localStorage.removeItem(QR_DRAFT_STORAGE_KEY);
      return null;
    }
    return isRecord(payload.state) ? payload.state : null;
  } catch {
    return null;
  }
}

export function clearQrDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(QR_DRAFT_STORAGE_KEY);
  } catch {
    // Storage may be disabled; there is nothing else to clear.
  }
}
