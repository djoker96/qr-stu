import type { BarcodeDesign } from "./barcode-data";

export const BARCODE_EXPORT_FORMATS = ["png", "jpeg", "webp", "svg", "pdf", "eps"] as const;
export type BarcodeExportFormat = (typeof BARCODE_EXPORT_FORMATS)[number];
/** Bề rộng ảnh mong muốn; kích thước thật làm tròn lên bội số nguyên để mép vạch không bị nhòe. */
export const BARCODE_EXPORT_SIZES = [600, 1200, 2400] as const;
export type BarcodeExportSize = (typeof BARCODE_EXPORT_SIZES)[number];

const MAX_PIXELS = 4_000_000;

export const exportExtension = (format: BarcodeExportFormat) => (format === "jpeg" ? "jpg" : format);

function viewBox(svg: string): { width: number; height: number } {
  const match = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(svg);
  if (!match) throw new Error("invalid_barcode_svg");
  return { width: Number(match[1]), height: Number(match[2]) };
}

export function rasterScale(width: number, height: number, target: number): number {
  const wanted = Math.ceil(target / width);
  const allowed = Math.floor(Math.sqrt(MAX_PIXELS / (width * height)));
  return Math.max(1, Math.min(wanted, allowed));
}

/** Các bề rộng thật sẽ xuất ra cho mã này; mã rất dài có thể chỉ còn một cỡ. */
export function exportWidths(svg: string): { size: BarcodeExportSize; width: number }[] {
  const { width, height } = viewBox(svg);
  const options = BARCODE_EXPORT_SIZES.map((size) => ({ size, width: width * rasterScale(width, height, size) }));
  return options.filter((option, index) => index === 0 || option.width !== options[index - 1]!.width);
}

/** SVG chỉ có viewBox không cho trình duyệt biết kích thước thật khi vẽ lên canvas. */
export function sizedSvg(svg: string, scale: number): string {
  const { width, height } = viewBox(svg);
  return svg.replace("<svg ", `<svg width="${width * scale}" height="${height * scale}" `);
}

export const barcodeDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export async function drawBarcode(svg: string, background: string, target: number): Promise<HTMLCanvasElement> {
  const { width, height } = viewBox(svg);
  const scale = rasterScale(width, height, target);
  const image = new window.Image();
  image.src = barcodeDataUrl(sizedSvg(svg, scale));
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("canvas_unavailable");
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function barcodeBlob(svg: string, design: Pick<BarcodeDesign, "background">, format: BarcodeExportFormat, size: BarcodeExportSize): Promise<Blob> {
  if (format === "svg") return new Blob([sizedSvg(svg, 1)], { type: "image/svg+xml" });
  const canvas = await drawBarcode(svg, design.background, size);
  if (format === "pdf" || format === "eps") {
    const { barcodeDocumentBlob } = await import("./barcode-document-export");
    return barcodeDocumentBlob(canvas, format);
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("export_failed"))), `image/${format}`, 0.95));
}

/** Tên file an toàn trên mọi hệ điều hành, bỏ dấu tiếng Việt. */
export function barcodeFileName(name: string, format: BarcodeExportFormat): string {
  const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${slug || "barcode"}.${exportExtension(format)}`;
}

export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
