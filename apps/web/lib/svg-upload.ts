/**
 * Kiểm tra SVG ở tầng ingest.
 *
 * mimeType của upload do client tự khai (`file.type`) nên không tin được: phải
 * sniff nội dung thật. Với SVG thì reject thay vì strip — sanitizer tự viết luôn
 * rò, còn từ chối thì người dùng biết ngay và export lại logo cho sạch.
 */

/** Logo QR không cần lớn; chặn cả SVG khổng lồ làm treo trình duyệt khi render. */
export const MAX_SVG_LOGO_BYTES = 512 * 1024;

const SVG_HEAD = /^\s*(?:<\?xml|<!doctype\s+svg|<svg)/i;

const SVG_UNSAFE: Array<[RegExp, string]> = [
  [/<\s*script/i, "thẻ <script>"],
  [/<\s*foreignObject/i, "thẻ <foreignObject>"],
  [/<\s*(?:iframe|embed|object)/i, "thẻ nhúng"],
  [/<!ENTITY/i, "khai báo <!ENTITY>"],
  [/\son[a-z]+\s*=/i, "thuộc tính sự kiện on*"],
  [
    /(?:href|xlink:href|src)\s*=\s*["']?\s*(?:javascript:|data:text\/html)/i,
    "URL script",
  ],
  // Tham chiếu ra ngoài vừa là rủi ro bảo mật vừa hỏng chức năng: khi rasterize
  // sang PNG/JPEG/PDF, SVG-as-image chặn external resource nên logo mất âm thầm.
  [/(?:href|xlink:href|src)\s*=\s*["']?\s*(?:https?:)?\/\//i, "tham chiếu ra ngoài"],
  [/<\s*(?:[\w.-]+:)?(?:script|foreignObject|animate\w*|set|discard)\b/i, "nội dung động"],
  [/<\?xml-stylesheet|@import|xml:base\s*=|url\(\s*["']?(?!["'\s#])/i, "tài nguyên bên ngoài"],
  [/\b(?:href|src)\s*=\s*["'](?!#|data:image\/(?:png|jpe?g|webp|gif);base64,)/i, "liên kết không hỗ trợ"],
];

export function looksLikeSvg(head: string): boolean {
  return SVG_HEAD.test(head);
}

/** null = hợp lệ, string = lý do từ chối (tiếng Việt, trả thẳng cho user). */
export function rejectUnsafeSvg(source: string): string | null {
  if (source.length > MAX_SVG_LOGO_BYTES) return "SVG vượt quá 512KB";
  for (const [pattern, label] of SVG_UNSAFE) {
    if (pattern.test(source)) return `SVG chứa ${label} không được phép`;
  }
  return null;
}

export type SvgUploadCheck =
  | { ok: true; mimeType: string }
  | { ok: false; error: string };

export function checkSvgBytes(bytes: Uint8Array): SvgUploadCheck {
  if (bytes.byteLength > MAX_SVG_LOGO_BYTES) return { ok: false, error: "SVG vượt quá 512KB" };
  const source = new TextDecoder().decode(bytes);
  if (!looksLikeSvg(source) || !/<svg[\s/>]/i.test(source)) {
    return { ok: false, error: "file không phải SVG hợp lệ" };
  }
  const reason = rejectUnsafeSvg(source);
  if (reason) return { ok: false, error: reason };
  return { ok: true, mimeType: "image/svg+xml" };
}

/**
 * Kiểm file upload nếu nó tự khai là SVG hoặc nội dung nhìn như SVG.
 * Trả về mimeType đã chuẩn hoá khi hợp lệ, hoặc lý do để route trả 400.
 * File raster (PNG/JPEG/PDF…) không khớp SVG_HEAD nên đi qua nguyên vẹn.
 */
export function checkSvgUpload(
  buffer: Buffer,
  originalName: string,
  mimeType: string,
): SvgUploadCheck {
  const claimed =
    mimeType.toLowerCase() === "image/svg+xml" || /\.svg$/i.test(originalName);
  if (!claimed && !looksLikeSvg(buffer.subarray(0, 256).toString("utf8"))) {
    return { ok: true, mimeType };
  }
  return checkSvgBytes(buffer);
}
