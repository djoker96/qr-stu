import bwipjs from "bwip-js/browser";

export const BARCODE_FORMATS = [
  { id: "code-128", encoder: "code128", label: "Code 128", example: "ABC-123456" },
  { id: "code-39", encoder: "code39", label: "Code 39", example: "ABC-123456" },
  { id: "ean-13", encoder: "ean13", label: "EAN-13", example: "4006381333931" },
  { id: "ean-8", encoder: "ean8", label: "EAN-8", example: "96385074" },
  { id: "upc-a", encoder: "upca", label: "UPC-A", example: "036000291452" },
  { id: "upc-e", encoder: "upce", label: "UPC-E", example: "04252614" },
  { id: "itf-14", encoder: "itf14", label: "ITF-14", example: "10012345000017" },
  { id: "gs1-128", encoder: "gs1-128", label: "GS1-128", example: "(01)09521234543213(3103)000123" },
  { id: "isbn", encoder: "isbn", label: "ISBN", example: "9780306406157" },
  { id: "data-matrix", encoder: "datamatrix", label: "Data Matrix", example: "QR-STU-123456" },
] as const;

export type BarcodeFormat = typeof BARCODE_FORMATS[number]["id"];
export type BarcodeDesign = { format: BarcodeFormat; value: string; foreground: string; background: string; margin: number; showText: boolean };

export function createBarcodeSvg(design: BarcodeDesign): string {
  const format = BARCODE_FORMATS.find(({ id }) => id === design.format);
  if (!format || !design.value.trim() || design.value.length > 2000) throw new Error("invalid_barcode_value");
  if (![design.foreground, design.background].every((color) => /^#[0-9a-f]{6}$/i.test(color))) throw new Error("invalid_barcode_color");
  if (!Number.isFinite(design.margin) || design.margin < 0 || design.margin > 40) throw new Error("invalid_barcode_margin");
  const digits = design.value.replace(/[\s-]/g, "");
  const isbn13 = design.format === "isbn" && /^(978|979)\d{10}$/.test(digits);
  return bwipjs.toSVG({
    bcid: isbn13 ? "ean13" : format.encoder,
    text: isbn13 ? digits : design.value.trim(),
    scale: 3,
    height: 14,
    padding: design.margin,
    barcolor: design.foreground.slice(1),
    backgroundcolor: design.background.slice(1),
    textcolor: design.foreground.slice(1),
    includetext: design.showText,
    textxalign: "center",
  });
}
