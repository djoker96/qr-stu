import { matchesImageType, QR_IMAGE_LIMITS, QR_IMAGE_TYPES, type ArtworkKind } from "./qr-artwork";
import { QR_DRAFT_MAX_BYTES } from "./qr-draft";
import { resolveArtworkSvg } from "./qr-renderer";
import { MAX_SVG_LOGO_BYTES } from "./svg-upload";

// Reserve room for the text fields and data URL prefixes in a 1 MiB draft.
const IMAGE_BUDGET = QR_DRAFT_MAX_BYTES - 24 * 1024;
const BACKGROUND_EDGE = 1254;

export async function prepareQrImage(file: File, kind: ArtworkKind, otherImage?: string): Promise<string> {
  const background = kind === "background";
  if (!QR_IMAGE_TYPES.includes(file.type) || !file.size) throw new Error("qrImageInvalid");
  if (file.size > QR_IMAGE_LIMITS[kind]) throw new Error("qrImageLimit");
  if (file.type === "image/svg+xml" && file.size > MAX_SVG_LOGO_BYTES) throw new Error("qrImageSvgLimit");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesImageType(bytes, file.type)) throw new Error("qrImageInvalid");

  const available = IMAGE_BUDGET - (otherImage?.length ?? 0);
  let source: Blob = file;
  if (file.type === "image/svg+xml") {
    const svg = await resolveArtworkSvg(new TextDecoder().decode(bytes), background ? BACKGROUND_EDGE : undefined);
    if (!background) {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      // Preserve the original paths in SVG, PDF and EPS exports.
      if (data.length > available) throw new Error("qrImageDraftLimit");
      return data;
    }
    source = new Blob([svg], { type: file.type });
  }

  const uri = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = uri;
    await image.decode();
    return optimizeQrImage(image, kind, available);
  } finally {
    URL.revokeObjectURL(uri);
  }
}

export function optimizeQrImage(image: HTMLImageElement, kind: ArtworkKind, available = IMAGE_BUDGET): string {
  const { naturalWidth: w, naturalHeight: h } = image;
  if (!w || !h) throw new Error("qrImageInvalid");
  const background = kind === "background";
  const width = background ? Math.min(w, h) : w;
  const height = background ? width : h;
  const scale = Math.min(1, (background ? BACKGROUND_EDGE : 512) / Math.max(width, height));
  const budget = Math.min(available, background ? 680 * 1024 : 320 * 1024);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("qrImageInvalid");
  for (const factor of [1, 0.8, 0.6, 0.45]) {
    canvas.width = Math.max(1, Math.round(width * scale * factor));
    canvas.height = Math.max(1, Math.round(height * scale * factor));
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, (w - width) / 2, (h - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
    if (!background) {
      const png = canvas.toDataURL("image/png");
      if (png.length <= budget) return png;
    }
    for (const quality of [0.94, 0.86, 0.76]) {
      const data = canvas.toDataURL("image/webp", quality);
      if (data.length <= budget && data.startsWith("data:image/")) return data;
      // Browsers without a WebP encoder return a PNG regardless of quality.
      if (data.startsWith("data:image/png")) break;
    }
  }
  throw new Error("qrImageDraftLimit");
}
