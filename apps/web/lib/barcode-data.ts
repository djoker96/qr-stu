// Quy tắc dữ liệu mã vạch, thuần tính toán: dùng chung cho form, API và test.
// Không import bwip-js ở đây để danh sách dashboard không phải tải bộ vẽ.

type FormatRule = Readonly<{
  id: string;
  encoder: string;
  label: string;
  example: string;
  /** Vùng trống tối thiểu mỗi bên, tính theo bề rộng vạch mảnh nhất (module). */
  quietZone: number;
  /** Số chữ số bắt buộc, gồm cả số kiểm tra. */
  digits?: number;
  maxLength?: number;
}>;

export const BARCODE_FORMATS = [
  { id: "code-128", encoder: "code128", label: "Code 128", example: "ABC-123456", quietZone: 10, maxLength: 80 },
  { id: "code-39", encoder: "code39", label: "Code 39", example: "ABC-123", quietZone: 10, maxLength: 60 },
  { id: "ean-13", encoder: "ean13", label: "EAN-13", example: "4006381333931", quietZone: 11, digits: 13 },
  { id: "ean-8", encoder: "ean8", label: "EAN-8", example: "96385074", quietZone: 7, digits: 8 },
  { id: "upc-a", encoder: "upca", label: "UPC-A", example: "036000291452", quietZone: 9, digits: 12 },
  { id: "upc-e", encoder: "upce", label: "UPC-E", example: "01234565", quietZone: 9, digits: 8 },
  // bwip-js đã vẽ sẵn vùng trống bên trong khung viền của ITF-14.
  { id: "itf-14", encoder: "itf14", label: "ITF-14", example: "15400141288763", quietZone: 0, digits: 14 },
  { id: "gs1-128", encoder: "gs1-128", label: "GS1-128", example: "(01)15400141288763(10)LOT-42(17)271231", quietZone: 10 },
  { id: "isbn", encoder: "isbn", label: "ISBN", example: "978-0-306-40615-7", quietZone: 11 },
  { id: "data-matrix", encoder: "datamatrix", label: "Data Matrix", example: "QR-STU-123456", quietZone: 2, maxLength: 500 },
] as const satisfies readonly FormatRule[];

export type BarcodeFormat = (typeof BARCODE_FORMATS)[number]["id"];

export type BarcodeDesign = {
  format: BarcodeFormat;
  value: string;
  /** Mã phụ 2/5 số của EAN-13, hoặc mã giá 5 số của ISBN. */
  addon?: string;
  foreground: string;
  background: string;
  margin: number;
  showText: boolean;
};

export const DEFAULT_BARCODE_STYLE = { foreground: "#000000", background: "#ffffff", margin: 12, showText: true } as const;
export const MAX_BARCODE_MARGIN = 40;
/** Chặn đầu vào bất thường trước khi chạy quy tắc của từng loại. */
export const MAX_BARCODE_VALUE = 600;

const FORMAT_BY_ID = new Map<string, FormatRule>(BARCODE_FORMATS.map((format) => [format.id, format]));

export function isBarcodeFormat(value: unknown): value is BarcodeFormat {
  return typeof value === "string" && FORMAT_BY_ID.has(value);
}

export function barcodeFormat(id: BarcodeFormat): FormatRule {
  return FORMAT_BY_ID.get(id)!;
}

export function supportsAddon(format: BarcodeFormat): boolean {
  return format === "ean-13" || format === "isbn";
}

export type BarcodeIssueCode =
  | "empty" | "ascii" | "code39" | "too_long" | "digits" | "length" | "check_digit" | "upce_system"
  | "isbn" | "addon" | "price_addon" | "gs1_format" | "gs1_value" | "gs1_too_long" | "rejected";

export type BarcodeIssue = {
  code: BarcodeIssueCode;
  field: "value" | "addon";
  /** Độ dài mong đợi hoặc tối đa, tuỳ mã lỗi. */
  length?: number;
  /** Giá trị đã sửa; với GS1-128 là giá trị của riêng mã định danh `ai`. */
  suggestion?: string;
  ai?: string;
};

export type BarcodeValidation =
  | { ok: true; value: string; addon?: string }
  | { ok: false; issue: BarcodeIssue };

/** Số kiểm tra modulo 10 của GS1: trọng số 3, 1 tính từ phải sang. */
export function checkDigit(body: string): string {
  let sum = 0;
  for (let index = 0; index < body.length; index++) sum += Number(body[body.length - 1 - index]) * (index % 2 ? 1 : 3);
  return String((10 - (sum % 10)) % 10);
}

/** Số kiểm tra UPC-E tính trên dạng UPC-A đầy đủ. `body` = số hệ thống + 6 số. */
function upceCheckDigit(body: string): string {
  const [system, a, b, c, d, e, last] = body;
  const expanded = last! <= "2" ? `${a}${b}${last}0000${c}${d}${e}`
    : last === "3" ? `${a}${b}${c}00000${d}${e}`
    : last === "4" ? `${a}${b}${c}${d}00000${e}`
    : `${a}${b}${c}${d}${e}0000${last}`;
  return checkDigit(system + expanded);
}

function isbn10CheckDigit(body: string): string {
  let sum = 0;
  for (let index = 0; index < 9; index++) sum += Number(body[index]) * (10 - index);
  const digit = (11 - (sum % 11)) % 11;
  return digit === 10 ? "X" : String(digit);
}

const compact = (value: string) => value.replace(/[\s-]/g, "");
const PRINTABLE_ASCII = /^[\x20-\x7e]*$/;
const CODE39 = /^[0-9A-Z \-.$/+%]*$/;

function fail(code: BarcodeIssueCode, extra: Partial<BarcodeIssue> = {}): BarcodeValidation {
  return { ok: false, issue: { code, field: "value", ...extra } };
}

/** `null` khi hợp lệ. Thiếu đúng một số cuối cũng được xem là thiếu số kiểm tra. */
function digitIssue(value: string, length: number, check = checkDigit): Partial<BarcodeIssue> & { code: BarcodeIssueCode } | null {
  if (!/^\d+$/.test(value)) return { code: "digits" };
  if (value.length !== length && value.length !== length - 1) return { code: "length", length };
  const body = value.slice(0, length - 1);
  const suggestion = body + check(body);
  return suggestion === value ? null : { code: "check_digit", suggestion };
}

function validateIsbn(raw: string): BarcodeValidation {
  const value = raw.trim().toUpperCase();
  const digits = compact(value);
  if (/^97[89]\d{9,10}$/.test(digits)) {
    const issue = digitIssue(digits, 13);
    return issue ? fail(issue.code, issue) : { ok: true, value };
  }
  if (!/^\d{9}[\dX]?$/.test(digits)) return fail("isbn");
  const suggestion = digits.slice(0, 9) + isbn10CheckDigit(digits);
  return suggestion === digits ? { ok: true, value } : fail("check_digit", { suggestion });
}

export function validateBarcode({ format, value: raw, addon: rawAddon }: Pick<BarcodeDesign, "format" | "value" | "addon">): BarcodeValidation {
  const rule = barcodeFormat(format);
  if (!raw.trim()) return fail("empty");
  let result: BarcodeValidation;
  if (rule.digits) {
    const value = compact(raw);
    if (format === "upc-e" && /^[2-9]/.test(value)) return fail("upce_system");
    const issue = digitIssue(value, rule.digits, format === "upc-e" ? upceCheckDigit : checkDigit);
    result = issue ? fail(issue.code, issue) : { ok: true, value };
  } else if (format === "isbn") {
    result = validateIsbn(raw);
  } else if (format === "gs1-128") {
    result = validateGs1(raw.trim());
  } else {
    const value = raw.trim();
    if (value.length > rule.maxLength!) return fail("too_long", { length: rule.maxLength });
    if (format === "code-39") {
      const upper = value.toUpperCase();
      result = CODE39.test(value) ? { ok: true, value } : fail("code39", CODE39.test(upper) ? { suggestion: upper } : {});
    } else result = PRINTABLE_ASCII.test(value) ? { ok: true, value } : fail("ascii");
  }
  if (!result.ok || !supportsAddon(format)) return result;
  const addon = compact(rawAddon ?? "");
  if (!addon) return result;
  if (format === "isbn" ? !/^\d{5}$/.test(addon) : !/^(\d{2}|\d{5})$/.test(addon))
    return fail(format === "isbn" ? "price_addon" : "addon", { field: "addon" });
  return { ...result, addon };
}

// ---------- GS1-128 ----------

export type Gs1Field = { ai: string; value: string };
export type Gs1Kind = "digits" | "text" | "date";
export type Gs1Identifier = Readonly<{ ai: string; kind: Gs1Kind; length: number; check?: boolean }>;

/** Các mã định danh có ô nhập riêng. Mã khác vẫn dùng được ở chế độ nhập trực tiếp. */
export const GS1_IDENTIFIERS: readonly Gs1Identifier[] = [
  { ai: "00", kind: "digits", length: 18, check: true },
  { ai: "01", kind: "digits", length: 14, check: true },
  { ai: "02", kind: "digits", length: 14, check: true },
  { ai: "10", kind: "text", length: 20 },
  { ai: "11", kind: "date", length: 6 },
  { ai: "13", kind: "date", length: 6 },
  { ai: "15", kind: "date", length: 6 },
  { ai: "17", kind: "date", length: 6 },
  { ai: "21", kind: "text", length: 20 },
  { ai: "30", kind: "digits", length: 8 },
  { ai: "37", kind: "digits", length: 8 },
];
const GS1_BY_AI = new Map(GS1_IDENTIFIERS.map((item) => [item.ai, item]));
export const gs1Identifier = (ai: string) => GS1_BY_AI.get(ai);

const GS1_MAX_CHARACTERS = 48;
// Bộ ký tự 82 của GS1, trừ ngoặc đơn vì ngoặc dùng để phân tách mã định danh.
const GS1_TEXT = /^[!"%&'*+,\-./0-9:;<=>?A-Z_a-z]+$/;
// Các nhóm AI có độ dài định sẵn không cần ký tự ngăn cách FNC1 phía sau.
const GS1_FIXED_LENGTH = /^(0[0-4]|1[1-9]|20|3[1-6]|41)/;

export function buildGs1(fields: readonly Gs1Field[]): string {
  return fields.map(({ ai, value }) => `(${ai})${value}`).join("");
}

export function parseGs1(value: string): Gs1Field[] | null {
  if (!/^(\(\d{2,4}\)[^()]*)+$/.test(value)) return null;
  return Array.from(value.matchAll(/\((\d{2,4})\)([^()]*)/g), ([, ai, data]) => ({ ai: ai!, value: data! }));
}

/** `20YY-MM-DD` → `YYMMDD`; ngày `00` là cách GS1 ghi "cuối tháng". */
export function isoToGs1Date(iso: string, endOfMonth = false): string {
  const match = /^\d{2}(\d{2})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? `${match[1]}${match[2]}${endOfMonth ? "00" : match[3]}` : "";
}

export function gs1DateToIso(value: string): string {
  const match = /^(\d{2})(\d{2})(\d{2})$/.exec(value);
  if (!match) return "";
  const year = 2000 + Number(match[1]), month = Number(match[2]);
  if (month < 1 || month > 12) return "";
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Number(match[3]) || lastDay;
  return day > lastDay ? "" : `${year}-${match[2]}-${String(day).padStart(2, "0")}`;
}

function gs1FieldIssue({ ai, value }: Gs1Field): BarcodeValidation | null {
  const rule = GS1_BY_AI.get(ai);
  if (!rule) return GS1_TEXT.test(value) ? null : fail("gs1_value", { ai });
  if (rule.check) {
    const issue = digitIssue(value, rule.length);
    if (!issue) return null;
    return issue.suggestion ? fail("check_digit", { ai, suggestion: issue.suggestion }) : fail("gs1_value", { ai, length: rule.length });
  }
  const valid = rule.kind === "date" ? gs1DateToIso(value) !== ""
    : value.length <= rule.length && (rule.kind === "digits" ? /^\d+$/ : GS1_TEXT).test(value);
  return valid ? null : fail("gs1_value", { ai, length: rule.length });
}

function validateGs1(value: string): BarcodeValidation {
  const fields = parseGs1(value);
  return fields ? validateGs1Fields(fields) : fail("gs1_format");
}

/** Dòng để trống được bỏ qua: form luôn hiện sẵn GTIN, lô và hạn dùng nhưng không bắt điền đủ. */
function validateGs1Fields(all: readonly Gs1Field[]): BarcodeValidation {
  const fields = all.filter((field) => field.value);
  if (!fields.length) return fail("empty");
  for (const field of fields) {
    const issue = gs1FieldIssue(field);
    if (issue) return issue;
  }
  const length = fields.reduce((total, field, index) =>
    total + field.ai.length + field.value.length + (index < fields.length - 1 && !GS1_FIXED_LENGTH.test(field.ai) ? 1 : 0), 0);
  return length > GS1_MAX_CHARACTERS ? fail("gs1_too_long", { length: GS1_MAX_CHARACTERS }) : { ok: true, value: buildGs1(fields) };
}

// ---------- Dữ liệu không tin cậy (API, bản nháp) ----------

const HEX = /^#[0-9a-f]{6}$/i;

/** Chỉ kiểm tra kiểu và giới hạn; tính hợp lệ của giá trị do `validateBarcode` quyết định. */
export function coerceBarcodeInput(raw: unknown): BarcodeDesign | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const input = { ...DEFAULT_BARCODE_STYLE, ...raw } as Record<string, unknown>;
  const { format, value, addon, foreground, background, margin, showText } = input;
  if (!isBarcodeFormat(format) || typeof value !== "string" || value.length > MAX_BARCODE_VALUE) return null;
  if (addon !== undefined && addon !== null && (typeof addon !== "string" || addon.length > 16)) return null;
  if (typeof foreground !== "string" || !HEX.test(foreground) || typeof background !== "string" || !HEX.test(background)) return null;
  if (typeof margin !== "number" || !Number.isInteger(margin) || margin < 0 || margin > MAX_BARCODE_MARGIN) return null;
  if (typeof showText !== "boolean") return null;
  return { format, value, ...(typeof addon === "string" && addon ? { addon } : {}), foreground, background, margin, showText };
}
