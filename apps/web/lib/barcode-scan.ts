import { barcodeFormat, checkDigit, validateBarcode, type BarcodeDesign, type BarcodeFormat } from "./barcode-data";
import { readUpceRow } from "./barcode-upce";

export type ScanLevel = "high" | "medium" | "low" | "unreadable";
export type ScanReason = "decode" | "contrast" | "quiet_zone";
export type ScanRating = { level: ScanLevel; reasons: ScanReason[] };

const LEVELS: ScanLevel[] = ["unreadable", "low", "medium", "high"];

/** Kênh màu sRGB `#rrggbb` ở vị trí `start`, đổi sang cường độ tuyến tính 0..1. */
function channel(hex: string, start: number): number {
  const value = parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}
const luminance = (hex: string) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);

/**
 * Chênh lệch phản xạ nền − vạch, 0..1 (âm khi vạch sáng hơn nền).
 * Máy quét ở quầy dùng ánh sáng đỏ nên vạch đỏ gần như vô hình với máy dù mắt vẫn thấy.
 */
export function symbolContrast(foreground: string, background: string): number {
  return Math.min(channel(background, 1) - channel(foreground, 1), luminance(background) - luminance(foreground));
}

/** Ngưỡng tương phản lấy theo thang phân hạng của ISO/IEC 15416 (0,55 = B, 0,40 = C, 0,20 = D). */
export function rateScan(design: BarcodeDesign, decoded: boolean): ScanRating {
  const contrast = symbolContrast(design.foreground, design.background);
  // Vạch sáng trên nền tối: máy quét thường không đọc mã đảo màu.
  if (luminance(design.foreground) >= luminance(design.background)) return { level: "unreadable", reasons: ["contrast"] };
  if (!decoded) return { level: "unreadable", reasons: contrast < 0.4 ? ["contrast"] : ["decode"] };
  const required = barcodeFormat(design.format).quietZone;
  const scores = {
    contrast: contrast >= 0.55 ? 3 : contrast >= 0.4 ? 2 : 1,
    quiet_zone: design.margin >= required ? 3 : design.margin >= required * 0.6 ? 2 : 1,
  };
  return {
    level: LEVELS[Math.min(scores.contrast, scores.quiet_zone)]!,
    reasons: (["contrast", "quiet_zone"] as const).filter((reason) => scores[reason] < 3),
  };
}

const GROUP_SEPARATOR = /\x1d|^\]C1/g;

function expectedText(design: BarcodeDesign): string | null {
  const checked = validateBarcode(design);
  if (!checked.ok) return null;
  if (design.format === "gs1-128") return checked.value.replace(/[()]/g, "");
  if (design.format !== "isbn") return checked.value;
  const digits = checked.value.replace(/[\s-]/g, "");
  const body = `978${digits.slice(0, 9)}`;
  return digits.length === 13 ? digits : body + checkDigit(body);
}

/** Đọc lại ảnh vừa tạo và so với dữ liệu đã nhập. `pixels` là RGBA. */
export async function decodeMatches(pixels: Uint8ClampedArray, width: number, height: number, design: BarcodeDesign): Promise<boolean> {
  const expected = expectedText(design);
  if (expected === null) return false;
  const gray = new Uint8ClampedArray(width * height);
  for (let index = 0; index < gray.length; index++)
    gray[index] = (pixels[index * 4]! * 306 + pixels[index * 4 + 1]! * 601 + pixels[index * 4 + 2]! * 117) >> 10;
  if (design.format === "upc-e") {
    const row = Math.floor(height / 2) * width;
    return readUpceRow(gray.slice(row, row + width)) === expected;
  }

  const { BarcodeFormat: Z, BinaryBitmap, DataMatrixReader, DecodeHintType, GlobalHistogramBinarizer, HybridBinarizer, MultiFormatOneDReader, RGBLuminanceSource } = await import("@zxing/library");
  const formats: Record<Exclude<BarcodeFormat, "upc-e">, number> = {
    "code-128": Z.CODE_128, "gs1-128": Z.CODE_128, "code-39": Z.CODE_39, "ean-13": Z.EAN_13, isbn: Z.EAN_13,
    "ean-8": Z.EAN_8, "upc-a": Z.UPC_A, "itf-14": Z.ITF, "data-matrix": Z.DATA_MATRIX,
  };
  const hints = new Map<number, unknown>([[DecodeHintType.POSSIBLE_FORMATS, [formats[design.format]]], [DecodeHintType.TRY_HARDER, true]]) as never;
  for (const Binarizer of [HybridBinarizer, GlobalHistogramBinarizer]) {
    try {
      const bitmap = new BinaryBitmap(new Binarizer(new RGBLuminanceSource(gray, width, height)));
      const result = design.format === "data-matrix" ? new DataMatrixReader().decode(bitmap, hints) : new MultiFormatOneDReader(hints).decode(bitmap, hints);
      if (result.getText().replace(GROUP_SEPARATOR, "") === expected) return true;
    } catch { /* thử cách nhị phân hoá còn lại */ }
  }
  return false;
}
