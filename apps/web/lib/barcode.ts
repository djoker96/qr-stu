import bwipjs from "bwip-js/browser";
import { barcodeFormat, coerceBarcodeInput, validateBarcode, type BarcodeDesign } from "./barcode-data";

export { BARCODE_FORMATS, type BarcodeDesign, type BarcodeFormat } from "./barcode-data";

export class InvalidBarcodeError extends Error {
  constructor(reason: string) {
    super(`invalid_barcode_${reason}`);
    this.name = "InvalidBarcodeError";
  }
}

export function createBarcodeSvg(input: BarcodeDesign): string {
  const design = coerceBarcodeInput(input);
  if (!design) throw new InvalidBarcodeError("options");
  const checked = validateBarcode(design);
  if (!checked.ok) throw new InvalidBarcodeError(checked.issue.code);

  let encoder = barcodeFormat(design.format).encoder;
  let text = checked.value;
  // bwip-js chỉ nhận ISBN có đủ dấu gạch; ISBN viết liền vẽ bằng EAN-13 tương đương.
  if (design.format === "isbn" && (text.match(/-/g)?.length ?? 0) !== (text.replace(/[\s-]/g, "").length === 13 ? 4 : 3)) {
    encoder = "ean13";
    text = isbn13(text);
  }
  const matrix = design.format === "data-matrix";
  // EAN/UPC/ISBN có vị trí chữ số theo chuẩn, xen giữa các vạch bảo vệ; căn giữa sẽ đè lên vạch.
  const centered = ["code128", "code39", "gs1-128", "itf14"].includes(encoder);
  try {
    return bwipjs.toSVG({
      bcid: encoder,
      text: checked.addon ? `${text} ${checked.addon}` : text,
      scale: 3,
      padding: design.margin,
      barcolor: design.foreground.slice(1),
      backgroundcolor: design.background.slice(1),
      // Ép chiều cao sẽ kéo méo ô vuông của Data Matrix.
      ...(matrix ? {} : { height: 14, textcolor: design.foreground.slice(1), includetext: design.showText, ...(centered ? { textxalign: "center" as const } : {}) }),
    });
  } catch {
    throw new InvalidBarcodeError("rejected");
  }
}

/** ISBN-10 và ISBN-13 cùng được in thành EAN-13; số 12 chữ số đủ để bwip-js tự thêm số kiểm tra. */
export function isbn13(value: string): string {
  const digits = value.replace(/[\s-]/g, "");
  return digits.length === 13 ? digits : `978${digits.slice(0, 9)}`;
}
