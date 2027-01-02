import { createBarcodeSvg } from "./barcode";
import { coerceBarcodeInput, validateBarcode, type BarcodeIssue } from "./barcode-data";
import { MAX_BARCODE_NAME } from "./barcode-record";

type ParsedBarcode = { name: string; format: string; value: string; addon: string | null; design: Record<string, unknown> };
export type BarcodeBodyError = { error: "invalid_input" } | { error: "invalid_barcode"; issue: BarcodeIssue };

/** Kiểm tra lại toàn bộ ở server, gồm cả bước dựng thử mã; không tin kết quả của trình duyệt. */
export function parseBarcodeBody(body: unknown): { ok: true; input: ParsedBarcode } | { ok: false; error: BarcodeBodyError } {
  const design = coerceBarcodeInput(body);
  const rawName = design && (body as { name?: unknown }).name;
  const name = typeof rawName === "string" ? rawName.trim() : "";
  if (!design || !name || name.length > MAX_BARCODE_NAME) return { ok: false, error: { error: "invalid_input" } };
  const checked = validateBarcode(design);
  if (!checked.ok) return { ok: false, error: { error: "invalid_barcode", issue: checked.issue } };
  try { createBarcodeSvg(design); }
  catch { return { ok: false, error: { error: "invalid_barcode", issue: { code: "rejected", field: "value" } } }; }
  const { format, foreground, background, margin, showText } = design;
  return { ok: true, input: { name, format, value: checked.value, addon: checked.addon ?? null, design: { foreground, background, margin, showText } } };
}
