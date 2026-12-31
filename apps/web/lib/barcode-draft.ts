import { coerceBarcodeInput, type BarcodeDesign } from "./barcode-data";

export const BARCODE_DRAFT_KEY = "qrstudio:barcode:v1";
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Bản nháp chỉ để làm tiếp trên cùng thiết bị; trình duyệt chặn storage thì bỏ qua.
export function saveBarcodeDraft(design: BarcodeDesign, now = Date.now()): boolean {
  try {
    window.localStorage.setItem(BARCODE_DRAFT_KEY, JSON.stringify({ expiresAt: now + TTL_MS, design }));
    return true;
  } catch { return false; }
}

export function readBarcodeDraft(now = Date.now()): BarcodeDesign | null {
  try {
    const draft = JSON.parse(window.localStorage.getItem(BARCODE_DRAFT_KEY) ?? "null") as { expiresAt?: unknown; design?: unknown } | null;
    if (typeof draft?.expiresAt !== "number" || draft.expiresAt <= now) return null;
    return coerceBarcodeInput(draft.design);
  } catch { return null; }
}

export function clearBarcodeDraft(): void {
  try { window.localStorage.removeItem(BARCODE_DRAFT_KEY); } catch { /* storage bị tắt */ }
}
