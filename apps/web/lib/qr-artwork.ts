import { checkSvgBytes, checkSvgUpload, type SvgUploadCheck } from "./svg-upload.ts";
import { MAX_UPLOAD_BYTES } from "./upload-limits.ts";

export const QR_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
export type ArtworkKind = "background" | "logo";
export const QR_IMAGE_LIMITS = { background: 8 * 1024 * 1024, logo: MAX_UPLOAD_BYTES };
/** Transient, optimized images only. Never spread these fields into QrDesign. */
export type PendingArtwork = Partial<Record<ArtworkKind, string>>;

/** Non-image uploads (e.g. PDF content) keep their existing upload flow. */
export function checkImageUpload(buffer: Buffer, name: string, type: string): SvgUploadCheck {
  const result = checkSvgUpload(buffer, name, type);
  if (!result.ok || result.mimeType === "image/svg+xml") return result;
  const mime = type.toLowerCase();
  if (QR_IMAGE_TYPES.includes(mime) && !matchesImageType(buffer, mime)) {
    return { ok: false, error: "Nội dung tệp không đúng định dạng ảnh" };
  }
  return result;
}

export function matchesImageType(bytes: Uint8Array, type: string) {
  const head = String.fromCharCode(...bytes.subarray(0, 12));
  if (type === "image/png") return head.startsWith("\x89PNG\r\n\x1a\n");
  if (type === "image/jpeg") return head.startsWith("\xff\xd8\xff");
  if (type === "image/webp") return head.startsWith("RIFF") && head.slice(8) === "WEBP";
  return type === "image/svg+xml" && checkSvgBytes(bytes).ok;
}

function decodeImageBytes(base64: string) {
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

// LCP reports can include the beginning of an image URL. Only expose an
// opaque URL for previews, including raster images embedded inside SVG logos.
export function createPreviewUrl(source: string) {
  const prefix = /^data:(image\/(?:png|jpe?g|webp|gif|svg\+xml));base64,/i.exec(source);
  if (!prefix) throw new Error("invalid_artwork");
  const bytes = decodeImageBytes(source.slice(prefix[0].length));
  return URL.createObjectURL(new Blob([bytes], { type: prefix[1] }));
}

export function artworkFile(source: string, kind: ArtworkKind): File {
  const prefix = /^data:(image\/(?:png|jpeg|webp|svg\+xml));base64,/.exec(source);
  if (!prefix || (kind === "background" && prefix[1] === "image/svg+xml")) throw new Error("invalid_artwork");
  const type = prefix[1]!;
  const bytes = decodeImageBytes(source.slice(prefix[0].length));
  if (!matchesImageType(bytes, type)) throw new Error("invalid_artwork");
  const extension = type === "image/svg+xml" ? "svg" : type.slice(6);
  return new File([bytes], kind + "." + extension, { type });
}

export function isPendingArtwork(value: unknown): value is PendingArtwork {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    for (const [kind, image] of Object.entries(value)) {
      if ((kind !== "background" && kind !== "logo") || typeof image !== "string") return false;
      artworkFile(image, kind);
    }
    return true;
  } catch {
    return false;
  }
}
