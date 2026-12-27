import { readQrBackground, type QrCornerDotStyle, type QrCornerSquareStyle, type QrDesign, type QrDotStyle, type QrFrameStyle } from "@qr/qr-core/design";
import { artworkFile } from "./qr-artwork.ts";
import { allowsValue, PLANS, type Tier } from "@qr/billing-core/plans";
import type { ExtensionFunction, Options } from "qr-code-styling";
import type { Font } from "fontkit";
import { looksLikeSvg, MAX_SVG_LOGO_BYTES, rejectUnsafeSvg } from "./svg-upload.ts";
import { qrBackgroundUrl } from "./qr-backgrounds.ts";

export type QrDownloadFormat =
  | "png"
  | "jpeg"
  | "svg"
  | "pdf"
  | "eps"
  | "print"
  | "jpg";

export const QR_DOWNLOAD_FORMATS = [
  { value: "png", label: "PNG" },
  { value: "jpeg", label: "JPEG" },
  { value: "svg", label: "SVG" },
  { value: "pdf", label: "PDF" },
  { value: "eps", label: "EPS" },
  { value: "print", label: "IN ẤN" },
] as const satisfies ReadonlyArray<{
  value: QrDownloadFormat;
  label: string;
}>;

export const QR_DOWNLOAD_SIZES = [512, 1024, 2048, 4096] as const;

export const EPS_TRANSPARENCY_NOTICE = "EPS không hỗ trợ độ trong suốt. Phần trong suốt đã được làm phẳng trên màu nền đã chọn, hoặc nền trắng nếu không có nền.";

export function qrExportErrorMessage(error: unknown): string {
  const messages: Record<string, string> = {
    qr_logo_unavailable: "Không tải được logo. Vui lòng tải lại logo hoặc thử lại.",
    qr_logo_invalid: "Logo SVG chứa nội dung không được hỗ trợ. Vui lòng chọn logo khác.",
    qr_caption_font_unavailable: "Không tải được chữ trên khung QR. Vui lòng thử lại.",
    qr_export_converter_unavailable: "Máy chủ chưa sẵn sàng để xuất PDF/EPS. Vui lòng thử lại sau.",
    qr_export_busy: "Máy chủ đang xử lý nhiều file. Vui lòng thử lại sau ít giây.",
    qr_export_timeout: "Xuất file mất quá nhiều thời gian. Vui lòng thử lại với kích thước nhỏ hơn.",
    qr_export_rate_limited: "Bạn đã xuất quá nhiều file. Vui lòng thử lại sau một phút.",
    qr_export_invalid: "Thiết kế QR chứa nội dung không được hỗ trợ khi xuất file.",
    qr_export_too_large: "File QR vượt giới hạn 15 MB. Vui lòng dùng logo nhỏ hơn.",
    qr_export_plan_required: "Gói hiện tại không hỗ trợ định dạng hoặc kích thước này.",
    unauthorized: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    MembershipError: "Bạn không có quyền xuất mã QR trong workspace này.",
    QrNotFoundError: "Mã QR không còn tồn tại trong workspace này.",
  };
  return (error instanceof Error && messages[error.message]) || "Không thể xuất file QR. Vui lòng thử lại.";
}

export interface DownloadOption<T> {
  value: T;
  label: string;
  locked: boolean;
}

/**
 * Định dạng / kích thước xuất file theo gói. UI hiện ĐỦ mọi option — cái ngoài gói
 * trả `locked: true` để khoá kèm nhãn PRO, thay vì ẩn đi (user không biết còn gì phía trên).
 * PDF/EPS được kiểm tra lại theo gói của chủ workspace tại endpoint export.
 */
export function downloadFormatOptions(tier: Tier): Array<DownloadOption<QrDownloadFormat>> {
  const allow = PLANS[tier].exportFormats;
  return QR_DOWNLOAD_FORMATS.map((f) => ({ ...f, locked: !allowsValue(allow, f.value) }));
}

export function downloadSizeOptions(tier: Tier): Array<DownloadOption<number>> {
  const max = PLANS[tier].exportMaxSize; // -1 = mọi size
  return QR_DOWNLOAD_SIZES.map((s) => ({
    value: s,
    label: `${s}×${s}`,
    locked: max >= 0 && s > max,
  }));
}

/** Size mặc định: option lớn nhất còn được phép và ≤ 1024. */
export function defaultDownloadSize(tier: Tier): number {
  const allowed = downloadSizeOptions(tier).filter((o) => !o.locked && o.value <= 1024);
  return allowed.at(-1)?.value ?? QR_DOWNLOAD_SIZES[0];
}

/** Chặn lệch state (UI hiện 512 nhưng state còn 1024) trước khi render file. */
function assertDownloadAllowed(tier: Tier, format: QrDownloadFormat, size: number): void {
  if (downloadFormatOptions(tier).some((o) => o.value === format && o.locked))
    throw new Error("download_format_locked");
  if (PLANS[tier].exportMaxSize >= 0 && size > PLANS[tier].exportMaxSize)
    throw new Error("download_size_locked");
}

/**
 * Sentinel nền trong suốt. Lặp literal thay vì value-import từ @qr/qr-core: import
 * giá trị sẽ kéo index.ts → storage.ts → @aws-sdk/client-s3 vào client bundle.
 */
export const TRANSPARENT_BACKGROUND = "transparent";

export const DEFAULT_QR_DESIGN: QrDesign = {
  version: 1,
  foreground: "#17202a",
  background: "#ffffff",
  dots: "square",
  cornerSquare: "square",
  cornerDot: "square",
  logoSize: 0.22,
  frame: "none",
  frameText: "QUÉT MÃ QR",
  margin: 8,
};

const CUSTOM_CORNER_SQUARES = new Set<QrCornerSquareStyle>([
  "rounded",
  "classy",
  "classy-rounded",
]);
const CUSTOM_CORNER_DOTS = new Set<QrCornerDotStyle>([
  "star",
  "diamond",
  "cross",
  "flower",
  "plus",
  "club",
  "heart",
]);
type CustomDotStyle = Exclude<
  QrDotStyle,
  "square" | "rounded" | "dots" | "classy" | "classy-rounded" | "extra-rounded"
>;
const CUSTOM_DOTS = new Set<QrDotStyle>([
  "diamond",
  "cross",
  "mosaic",
  "plus",
  "star",
  "heart",
  "sparkle",
  "small-square",
]);

const QR_FRAME_UNITS: Record<QrFrameStyle, readonly [number, number]> = {
  none: [1, 1],
  caption: [1, 1.2],
  badge: [1, 1.14],
  speech: [1, 1.24],
  banner: [1, 1.18],
  "tote-bag": [1, 1.35],
  ribbon: [1.18, 1.05],
  "pin-footer": [1, 1.2],
  phone: [1, 1.5],
  "pointer-caption": [1, 1.2],
  "detached-caption": [1, 1.28],
  "beer-mug": [1.18, 1.45],
};

export function getQrFrameBounds(frame: QrFrameStyle, size: number) {
  const [width, height] = QR_FRAME_UNITS[frame];
  return { width: size * width, height: size * height };
}

function setSvgAttribute(tag: string, name: string, value: string): string {
  const attribute = new RegExp(`\\s${name}=(['"])[^'"]*\\1`);
  return attribute.test(tag)
    ? tag.replace(attribute, ` ${name}="${value}"`)
    : tag.replace(/>$/, ` ${name}="${value}">`);
}

function svgNumber(value: number): string {
  return String(Math.round(value * 1_000_000) / 1_000_000);
}

export function normalizeQrSvgSize(svg: string, size: number): string {
  const root = svg.match(/<svg\b[^>]*>/)?.[0];
  if (!root) throw new Error("qr_svg_invalid");
  const viewBoxValue = root.match(/\sviewBox=(['"])([^'"]+)\1/)?.[2];
  if (!viewBoxValue) throw new Error("qr_svg_viewbox_invalid");
  const viewBox = viewBoxValue
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (viewBox.length !== 4 || viewBox.some(Number.isNaN))
    throw new Error("qr_svg_viewbox_invalid");

  const [x, y, width, height] = viewBox as [number, number, number, number];
  const side = Math.max(width, height);
  const squareViewBox = [
    x - (side - width) / 2,
    y - (side - height) / 2,
    side,
    side,
  ]
    .map(svgNumber)
    .join(" ");
  let normalizedRoot = setSvgAttribute(root, "width", String(size));
  normalizedRoot = setSvgAttribute(normalizedRoot, "height", String(size));
  normalizedRoot = setSvgAttribute(normalizedRoot, "viewBox", squareViewBox);
  return svg.replace(root, normalizedRoot);
}

interface QrRendererInstance {
  append(container?: HTMLElement): void;
  applyExtension(extension: ExtensionFunction): void;
  getRawData(
    extension?: "svg" | "png" | "jpeg" | "webp",
  ): Promise<Blob | Buffer | null>;
}

export function normalizeQrDesign(
  value?: Record<string, unknown> | QrDesign | null,
  hasLocalBackground = false,
): QrDesign {
  const design = value ?? {};
  return {
    ...DEFAULT_QR_DESIGN,
    ...readQrBackground(design, hasLocalBackground),
    version: 1,
    foreground:
      typeof design.foreground === "string"
        ? design.foreground
        : DEFAULT_QR_DESIGN.foreground,
    background:
      typeof design.background === "string"
        ? design.background
        : DEFAULT_QR_DESIGN.background,
    dots:
      typeof design.dots === "string"
        ? (design.dots as QrDesign["dots"])
        : DEFAULT_QR_DESIGN.dots,
    cornerSquare:
      typeof design.cornerSquare === "string"
        ? (design.cornerSquare as QrDesign["cornerSquare"])
        : DEFAULT_QR_DESIGN.cornerSquare,
    cornerDot:
      typeof design.cornerDot === "string"
        ? (design.cornerDot as QrDesign["cornerDot"])
        : DEFAULT_QR_DESIGN.cornerDot,
    gradient:
      design.gradient && typeof design.gradient === "object"
        ? (design.gradient as QrDesign["gradient"])
        : undefined,
    logoFileId:
      typeof design.logoFileId === "string" ? design.logoFileId : undefined,
    logoSize:
      typeof design.logoSize === "number"
        ? design.logoSize
        : DEFAULT_QR_DESIGN.logoSize,
    frame:
      typeof design.frame === "string"
        ? (design.frame as QrDesign["frame"])
        : DEFAULT_QR_DESIGN.frame,
    frameText:
      typeof design.frameText === "string"
        ? design.frameText
        : DEFAULT_QR_DESIGN.frameText,
    margin:
      typeof design.margin === "number"
        ? design.margin
        : DEFAULT_QR_DESIGN.margin,
  };
}

/**
 * qr-code-styling đo logo bằng `<img>`, và `<img>` trả naturalWidth = 0 cho SVG
 * chỉ có viewBox → drawQR() sẽ cấp ô logo kích thước 0. Ép width/height tường minh.
 */
export function sizeSvgLogo(source: string, px: number): string {
  try {
    // Có viewBox: pad thành vuông rồi set width/height — logo giữ tỉ lệ gốc nhờ
    // preserveAspectRatio ở bước inline.
    return normalizeQrSvgSize(source, px);
  } catch {
    const root = source.match(/<svg\b[^>]*>/)?.[0];
    if (!root) throw new Error("qr_logo_invalid");
    let next = setSvgAttribute(root, "width", String(px));
    next = setSvgAttribute(next, "height", String(px));
    return source.replace(root, next);
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** CSS logo đã resolve thành thuộc tính; prefix các ID và tham chiếu nội bộ. */
export function namespaceSvgIds(source: string, prefix: string): string {
  const ids = new Set(
    [...source.matchAll(/\sid\s*=\s*["']([^"']+)["']/g)].map((match) => match[1]!),
  );
  const classes = new Set(
    [...source.matchAll(/\sclass\s*=\s*["']([^"']+)["']/g)].flatMap((match) =>
      match[1]!.split(/\s+/).filter(Boolean),
    ),
  );

  let output = source;
  for (const id of ids) {
    const escaped = escapeRegExp(id);
    output = output
      .replace(
        new RegExp(`(\\sid\\s*=\\s*["'])${escaped}(["'])`, "g"),
        `$1${prefix}${id}$2`,
      )
      .replace(
        new RegExp(`url\\((["']?)#${escaped}\\1\\)`, "g"),
        `url($1#${prefix}${id}$1)`,
      )
      .replace(
        new RegExp(`((?:xlink:)?href\\s*=\\s*["'])#${escaped}(["'])`, "g"),
        `$1#${prefix}${id}$2`,
      );
  }
  for (const name of classes) {
    const escaped = escapeRegExp(name);
    output = output
      .replace(
        new RegExp(`(\\sclass\\s*=\\s*["'][^"']*?)\\b${escaped}\\b`, "g"),
        `$1${prefix}${name}`,
      )
      .replace(new RegExp(`\\.${escaped}\\b`, "g"), `.${prefix}${name}`);
  }
  return output;
}

interface ResolvedLogo {
  image: string;
  saveAsBlob: boolean;
  /** Chỉ có khi logo là SVG — nguồn để inline thành `<svg>` lồng giữ vector. */
  svgSource?: string;
}

/** Đủ lớn để `<img>` đo chính xác; không ảnh hưởng chất lượng vì output là vector. */
const LOGO_MEASURE_PX = 512;

/**
 * /api/files/:id trả `private, no-store` nên mỗi lần tinh chỉnh thiết kế sẽ tải lại
 * logo. Memo một ô: hot path là chỉnh design với cùng một logoUrl, nên đủ, và không
 * phình bộ nhớ như một Map không giới hạn.
 */
let logoCache: { url: string; logo: Promise<ResolvedLogo> } | undefined;

function resolveLogoImage(logoUrl: string): Promise<ResolvedLogo> {
  // A private draft must never enter the module-level URL cache or fetch().
  if (logoUrl.startsWith("data:")) return prepareLogo(artworkFile(logoUrl, "logo"));
  if (logoCache?.url === logoUrl) return logoCache.logo;
  const logo = fetchLogoImage(logoUrl);
  logoCache = { url: logoUrl, logo };
  // Đừng cache lỗi: người dùng upload lại phải thử lại được.
  logo.catch(() => {
    if (logoCache?.logo === logo) logoCache = undefined;
  });
  return logo;
}

async function fetchLogoImage(logoUrl: string): Promise<ResolvedLogo> {
  const response = await fetch(logoUrl).catch(() => { throw new Error("qr_logo_unavailable"); });
  if (!response.ok) throw new Error("qr_logo_unavailable");
  return prepareLogo(await response.blob());
}

async function prepareLogo(blob: Blob): Promise<ResolvedLogo> {
  // Private SVGs are served as attachments. Use the same bounded sniff as
  // upload validation, even if a logo starts with a long run of whitespace.
  const svg = blob.type === "image/svg+xml" ||
    (blob.size <= MAX_SVG_LOGO_BYTES && !blob.type.startsWith("image/") && looksLikeSvg(await blob.text()));
  if (!svg) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("qr_logo_invalid"));
      reader.onerror = () => reject(new Error("qr_logo_unavailable"));
      reader.readAsDataURL(blob);
    });
    const image = new Image();
    image.src = dataUrl;
    await image.decode().catch(() => { throw new Error("qr_logo_invalid"); });
    return { image: dataUrl, saveAsBlob: false };
  }

  const sized = sizeSvgLogo(await resolveArtworkSvg(await blob.text()), LOGO_MEASURE_PX);
  return {
    // encodeURIComponent thay vì btoa: btoa vỡ với UTF-8 (logo có chữ tiếng Việt).
    image: `data:image/svg+xml,${encodeURIComponent(sized)}`,
    // QRSVG constructor set _imageUri = options.image, nên saveAsBlob: false giữ
    // đúng data URI này thay vì XHR lại.
    saveAsBlob: false,
    svgSource: sized,
  };
}

export async function resolveArtworkSvg(source: string, backgroundEdge?: number): Promise<string> {
  if (rejectUnsafeSvg(source)) throw new Error("qr_logo_invalid");
  const parsed = new DOMParser().parseFromString(source, "image/svg+xml");
  const logo = parsed.documentElement;
  if (parsed.querySelector("parsererror") || logo.localName !== "svg" || logo.namespaceURI !== "http://www.w3.org/2000/svg")
    throw new Error("qr_logo_invalid");
  // Backgrounds cover the square. Logos use sizeSvgLogo to fit inside it.
  if (backgroundEdge) {
    if (!logo.hasAttribute("viewBox")) {
      const width = Number.parseFloat(logo.getAttribute("width") ?? "");
      const height = Number.parseFloat(logo.getAttribute("height") ?? "");
      if (width > 0 && height > 0) logo.setAttribute("viewBox", `0 0 ${width} ${height}`);
    }
    logo.setAttribute("width", String(backgroundEdge));
    logo.setAttribute("height", String(backgroundEdge));
    logo.setAttribute("preserveAspectRatio", "xMidYMid slice");
  }
  logo.querySelectorAll("metadata").forEach(node => node.remove());
  for (const node of [logo, ...logo.querySelectorAll("*")]) {
    if (["script", "foreignObject", "animate", "set", "animateTransform", "animateMotion"].includes(node.localName))
      throw new Error("qr_logo_invalid");
    for (const attr of [...node.attributes]) {
      if (/^on/i.test(attr.localName) || attr.name === "xml:base" ||
          (["href", "src"].includes(attr.localName) && !/^(?:#|data:image\/(?:png|jpe?g|webp|gif);base64,)/i.test(attr.value)))
        throw new Error("qr_logo_invalid");
      if (attr.namespaceURI && !["http://www.w3.org/2000/xmlns/", "http://www.w3.org/1999/xlink", "http://www.w3.org/XML/1998/namespace"].includes(attr.namespaceURI))
        node.removeAttributeNode(attr);
    }
    if (node.namespaceURI !== "http://www.w3.org/2000/svg") node.remove();
  }
  if (!logo.querySelector("style, [style]") && !/currentColor/i.test(source))
    return new XMLSerializer().serializeToString(logo);

  // An isolated, scriptless document lets the browser resolve #id/class selectors
  // without either the logo CSS or application CSS changing the QR's colors.
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.setAttribute("sandbox", "allow-same-origin");
  const loaded = new Promise<void>((resolve, reject) => {
    frame.onload = () => resolve();
    frame.onerror = () => reject(new Error("qr_logo_invalid"));
  });
  frame.srcdoc = '<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:"><body></body>';
  document.body.appendChild(frame);
  try {
    await loaded;
    const isolated = frame.contentDocument!;
    const svg = isolated.importNode(logo, true);
    isolated.body.appendChild(svg);
    const properties = ["fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "opacity", "stop-color", "stop-opacity", "color", "clip-path", "clip-rule", "mask", "filter", "display", "visibility", "font-family", "font-size", "font-weight", "font-style", "text-anchor", "dominant-baseline", "letter-spacing", "paint-order", "vector-effect", "transform"];
    const resolved = [svg, ...svg.querySelectorAll("*")].filter(node => node.localName !== "style").map(node => {
      const computed = frame.contentWindow!.getComputedStyle(node);
      return { node, values: properties.map(property => [property, computed.getPropertyValue(property)] as const) };
    });
    for (const { node, values } of resolved) {
      node.removeAttribute("style");
      for (const [property, value] of values) {
        if (!value || (property === "transform" && value === "none")) continue;
        const local = value.replace(/url\((["']?)(.*?)\1\)/g, (_, _quote, target: string) => {
          const [documentUrl, id] = target.split("#");
          if (!id || (documentUrl && documentUrl !== isolated.URL.split("#")[0])) throw new Error("qr_logo_invalid");
          return `url(#${id})`;
        });
        node.setAttribute(property, local);
      }
    }
    svg.querySelectorAll("style").forEach(node => node.remove());
    return new XMLSerializer().serializeToString(svg);
  } finally {
    frame.remove();
  }
}

/** Đếm riêng từng lần render để hai mã QR trên cùng trang không đụng id nhau. */
let logoSequence = 0;

/**
 * Thay `<image>` mà qr-code-styling sinh ra bằng `<svg>` lồng thật, giữ đúng
 * x/y/width/height nó đã tính (kèm hideBackgroundDots). Nhờ vậy file SVG xuất ra là
 * vector mở được trong Illustrator/Inkscape và dùng chung cho mọi định dạng.
 */
function inlineSvgLogoExtension(
  svgSource: string,
  prefix: string,
): ExtensionFunction {
  return (svg) => {
    const placeholder = svg.querySelector("image");
    if (!placeholder) return;
    const attribute = (name: string) =>
      Number.parseFloat(placeholder.getAttribute(name)?.replace("px", "") ?? "0");

    const parsed = new DOMParser().parseFromString(
      namespaceSvgIds(svgSource, prefix),
      "image/svg+xml",
    );
    if (parsed.querySelector("parsererror")) throw new Error("qr_logo_invalid");

    const logo = svg.ownerDocument.importNode(
      parsed.documentElement,
      true,
    ) as unknown as SVGSVGElement;
    logo.removeAttribute("id");
    logo.setAttribute("x", svgNumber(attribute("x")));
    logo.setAttribute("y", svgNumber(attribute("y")));
    logo.setAttribute("width", svgNumber(attribute("width")));
    logo.setAttribute("height", svgNumber(attribute("height")));
    logo.setAttribute("preserveAspectRatio", "xMidYMid meet");
    // Keep transparency compositing inside the logo viewport. Cairo otherwise
    // expands an SVG logo's opacity group into an EPS fallback for the whole page.
    const [x, y, width, height] = (logo.getAttribute("viewBox") ?? `0 0 ${LOGO_MEASURE_PX} ${LOGO_MEASURE_PX}`).split(/[\s,]+/).map(Number);
    let clipId = `${prefix}viewport`;
    while (parsed.getElementById(clipId)) clipId += "-";
    const defs = svgElement(svg.ownerDocument, "defs", {});
    const clip = svgElement(svg.ownerDocument, "clipPath", { id: clipId });
    clip.appendChild(svgElement(svg.ownerDocument, "rect", { x: String(x), y: String(y), width: String(width), height: String(height) }));
    defs.appendChild(clip);
    const content = svgElement(svg.ownerDocument, "g", {
      "clip-path": `url(#${clipId})`,
      ...(logo.hasAttribute("opacity") ? { opacity: logo.getAttribute("opacity")! } : {}),
    });
    logo.removeAttribute("opacity");
    [...logo.childNodes].forEach(node => content.appendChild(node));
    logo.appendChild(defs);
    logo.appendChild(content);
    placeholder.replaceWith(logo);
  };
}

// Match the gallery's 72% inset panel, leaving space between the art and the code.
const BACKGROUND_PANEL = 0.72;
const BACKGROUND_INSET = (1 - BACKGROUND_PANEL) / 2;

function qrOptions(
  data: string,
  design: QrDesign,
  size: number,
  hasBackground: boolean,
  logo?: ResolvedLogo,
): Partial<Options> {
  const gradient = design.gradient
    ? {
        type: design.gradient.type,
        rotation: (design.gradient.rotation * Math.PI) / 180,
        colorStops: [
          { offset: 0, color: design.foreground },
          { offset: 1, color: design.gradient.color },
        ],
      }
    : undefined;
  const colorOptions = gradient ? { gradient } : { color: design.foreground };

  const margin = ((design.margin ?? 8) / 300) * size;
  return {
    type: "svg",
    width: size,
    height: size,
    margin: hasBackground ? size * (BACKGROUND_INSET + 0.04) + margin * BACKGROUND_PANEL : margin,
    data: data.trim() || "https://example.com",
    image: logo?.image,
    qrOptions: { errorCorrectionLevel: "H" },
    imageOptions: {
      saveAsBlob: logo?.saveAsBlob ?? true,
      hideBackgroundDots: true,
      imageSize: design.logoSize ?? 0.22,
      margin: size * 0.012,
      crossOrigin: "anonymous",
    },
    dotsOptions: {
      type: (CUSTOM_DOTS.has(design.dots ?? "square")
        ? "square"
        : design.dots) as NonNullable<Options["dotsOptions"]>["type"],
      ...colorOptions,
    },
    cornersSquareOptions: {
      type: CUSTOM_CORNER_SQUARES.has(design.cornerSquare ?? "square")
        ? "square"
        : design.cornerSquare,
      ...colorOptions,
    },
    cornersDotOptions: {
      type: CUSTOM_CORNER_DOTS.has(design.cornerDot ?? "square")
        ? "square"
        : (design.cornerDot as "square" | "dot" | undefined),
      ...colorOptions,
    },
    backgroundOptions: {
      color: hasBackground ? TRANSPARENT_BACKGROUND : qrPaperColor(design.background, design.foreground, design.frame),
    },
  };
}

const SVG_NS = "http://www.w3.org/2000/svg";

function svgElement(
  document: Document,
  name: string,
  attributes: Record<string, string>,
) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes))
    element.setAttribute(key, value);
  return element;
}

// Flatten only the artwork for opaque paper and EPS. Transparent custom
// backgrounds need their original alpha channel in SVG, PNG and PDF.
async function embedBackground(src: string, opacity: number, paper: string | null) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  canvas.width = canvas.height = Math.min(1254, side);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas_context_unavailable");
  if (paper) {
    context.fillStyle = paper;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.globalAlpha = opacity;
  context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  return paper ? canvas.toDataURL("image/jpeg", 0.97) : canvas.toDataURL("image/png");
}

type RenderTarget = "preview" | "export" | "eps";

async function backgroundExtension(
  src: string,
  design: QrDesign,
  size: number,
  target: RenderTarget,
): Promise<ExtensionFunction> {
  const preview = target === "preview";
  const paper = qrPaperColor(design.background, design.foreground, design.frame);
  const transparent = paper === TRANSPARENT_BACKGROUND;
  const opacity = (design.backgroundOpacity ?? 100) / 100;
  const keepAlpha = transparent && target !== "eps";
  const matte = keepAlpha && !design.backgroundTemplate ? null : transparent ? "#ffffff" : paper;
  const href = preview || !opacity ? src : await embedBackground(src, keepAlpha ? 1 : opacity, matte);
  return (svg) => {
    const doc = svg.ownerDocument;
    const bounds = { width: String(size), height: String(size) };
    const layer = svgElement(doc, "g", { "data-qr-background": design.backgroundTemplate ?? "custom" });
    if (!transparent) layer.append(svgElement(doc, "rect", { ...bounds, fill: paper }));
    if (opacity || preview) {
      const image = svgElement(doc, "image", { ...bounds, preserveAspectRatio: "xMidYMid slice", opacity: String(preview || keepAlpha ? opacity : 1) });
      image.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", href);
      layer.append(image);
    }
    const inset = svgNumber(size * BACKGROUND_INSET);
    const side = svgNumber(size * BACKGROUND_PANEL);
    layer.append(svgElement(doc, "rect", {
      x: inset, y: inset, width: side, height: side, rx: svgNumber(size * 0.07),
      fill: transparent ? contrastText(design.foreground) : paper,
    }));
    svg.prepend(layer);
  };
}

function cornerSquareExtension(style: QrCornerSquareStyle): ExtensionFunction {
  return (svg) => {
    const roundedRect = (x: number, y: number, size: number, radius: number, reverse = false) =>
      reverse
        ? `M${x + radius} ${y}A${radius} ${radius} 0 0 0 ${x} ${y + radius}V${y + size - radius}A${radius} ${radius} 0 0 0 ${x + radius} ${y + size}H${x + size - radius}A${radius} ${radius} 0 0 0 ${x + size} ${y + size - radius}V${y + radius}A${radius} ${radius} 0 0 0 ${x + size - radius} ${y}Z`
        : `M${x + radius} ${y}H${x + size - radius}A${radius} ${radius} 0 0 1 ${x + size} ${y + radius}V${y + size - radius}A${radius} ${radius} 0 0 1 ${x + size - radius} ${y + size}H${x + radius}A${radius} ${radius} 0 0 1 ${x} ${y + size - radius}V${y + radius}A${radius} ${radius} 0 0 1 ${x + radius} ${y}Z`;
    const leaf = (x: number, y: number, size: number, radius: number, reverse = false) =>
      reverse
        ? `M${x} ${y}V${y + size - radius}A${radius} ${radius} 0 0 0 ${x + radius} ${y + size}H${x + size}V${y + radius}A${radius} ${radius} 0 0 0 ${x + size - radius} ${y}Z`
        : `M${x} ${y}H${x + size - radius}A${radius} ${radius} 0 0 1 ${x + size} ${y + radius}V${y + size}H${x + radius}A${radius} ${radius} 0 0 1 ${x} ${y + size - radius}Z`;

    for (const path of svg.querySelectorAll<SVGPathElement>(
      'clipPath[id*="clip-path-corners-square"] path',
    )) {
      const values = (path.getAttribute("d")?.match(/-?\d*\.?\d+/g) ?? []).map(Number);
      if (values.length < 9) continue;
      const x = values[0]!;
      const y = values[1]!;
      const size = values[2]!;
      const innerX = values[5]!;
      const innerY = values[6]!;
      const innerSize = values[7]!;
      const shape = style === "rounded" ? roundedRect : leaf;
      const radius = style === "classy" ? size / 2 : size / 5;
      const innerRadius = style === "classy" ? innerSize / 2 : innerSize / 5;
      path.setAttribute(
        "d",
        // Opposite contour winding preserves holes in converters that ignore clip-rule.
        `${shape(x, y, size, radius)}${shape(innerX, innerY, innerSize, innerRadius, true)}`,
      );
    }
    svg.setAttribute("data-corner-square-style", style);
  };
}

export function cornerDotPath(
  style: Exclude<QrCornerDotStyle, "square" | "dot">,
  x: number,
  y: number,
  size: number,
): string {
  const p = (px: number, py: number) => `${x + px * size} ${y + py * size}`;
  switch (style) {
    case "star":
      return `M${p(.5, 0)}L${p(.62, .34)} ${p(.98, .35)} ${p(.69, .56)} ${p(.79, .91)} ${p(.5, .7)} ${p(.21, .91)} ${p(.31, .56)} ${p(.02, .35)} ${p(.38, .34)}Z`;
    case "diamond":
      return `M${p(.5, 0)}L${p(1, .5)} ${p(.5, 1)} ${p(0, .5)}Z`;
    case "cross":
      return `M${p(0, 0)}L${p(.5, .2)} ${p(1, 0)} ${p(.8, .5)} ${p(1, 1)} ${p(.5, .8)} ${p(0, 1)} ${p(.2, .5)}Z`;
    case "flower":
      return `M${p(.5, .3)}C${p(.36, -.08)} ${p(-.08, .36)} ${p(.3, .5)}C${p(-.08, .64)} ${p(.36, 1.08)} ${p(.5, .7)}C${p(.64, 1.08)} ${p(1.08, .64)} ${p(.7, .5)}C${p(1.08, .36)} ${p(.64, -.08)} ${p(.5, .3)}Z`;
    case "plus":
      return `M${p(.33, 0)}H${x + size * .67}V${y + size * .33}H${x + size}V${y + size * .67}H${x + size * .67}V${y + size}H${x + size * .33}V${y + size * .67}H${x}V${y + size * .33}H${x + size * .33}Z`;
    case "club":
      return `M${p(.5, .42)}C${p(.2, .28)} ${p(.28, 0)} ${p(.5, 0)}C${p(.72, 0)} ${p(.8, .28)} ${p(.65, .4)}C${p(1, .28)} ${p(1.08, .75)} ${p(.75, .78)}C${p(.62, .78)} ${p(.55, .7)} ${p(.55, .62)}L${p(.7, 1)}H${x + size * .3}L${p(.45, .62)}C${p(.45, .7)} ${p(.38, .78)} ${p(.25, .78)}C${p(-.08, .75)} ${p(0, .28)} ${p(.35, .4)}C${p(.2, .28)} ${p(.28, 0)} ${p(.5, 0)}Z`;
    case "heart":
      return `M${p(.5, 1)}L${p(.08, .58)}C${p(-.15, .28)} ${p(.15, -.1)} ${p(.5, .2)}C${p(.85, -.1)} ${p(1.15, .28)} ${p(.92, .58)}Z`;
  }
}

export function dotPatternPath(
  style: CustomDotStyle,
  x: number,
  y: number,
  size: number,
): string {
  if (style === "diamond" || style === "cross" || style === "plus" || style === "star" || style === "heart")
    return cornerDotPath(style, x, y, size);

  const p = (px: number, py: number) => `${x + px * size} ${y + py * size}`;
  if (style === "sparkle")
    return `M${p(.5, 0)}L${p(.62, .38)} ${p(1, .5)} ${p(.62, .62)} ${p(.5, 1)} ${p(.38, .62)} ${p(0, .5)} ${p(.38, .38)}Z`;

  const variant = Math.abs(Math.round(x / size) + Math.round(y / size)) % 3;
  const inset = style === "mosaic" ? .06 + variant * .07 : .18 + variant * .04;
  const shiftX = style === "small-square" ? (variant - 1) * .05 : 0;
  return `M${p(inset + shiftX, inset)}H${x + size * (1 - inset + shiftX)}V${y + size * (1 - inset)}H${x + size * (inset + shiftX)}Z`;
}

function customDotsExtension(style: CustomDotStyle): ExtensionFunction {
  return (svg) => {
    for (const rect of svg.querySelectorAll<SVGRectElement>(
      'clipPath[id*="clip-path-dot-color"] rect',
    )) {
      const x = Number(rect.getAttribute("x"));
      const y = Number(rect.getAttribute("y"));
      const size = Number(rect.getAttribute("width"));
      rect.replaceWith(svgElement(svg.ownerDocument, "path", {
        d: dotPatternPath(style, x, y, size),
      }));
    }
    svg.setAttribute("data-dot-style", style);
  };
}

function cornerDotExtension(style: Exclude<QrCornerDotStyle, "square" | "dot">): ExtensionFunction {
  return (svg) => {
    for (const rect of svg.querySelectorAll<SVGRectElement>(
      'clipPath[id*="clip-path-corners-dot"] rect',
    )) {
      const x = Number(rect.getAttribute("x"));
      const y = Number(rect.getAttribute("y"));
      const size = Number(rect.getAttribute("width"));
      rect.replaceWith(svgElement(svg.ownerDocument, "path", {
        d: cornerDotPath(style, x, y, size),
      }));
    }
    svg.setAttribute("data-corner-dot-style", style);
  };
}

export function contrastText(hex: string): string {
  const value = hex.replace("#", "");
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return red * 0.299 + green * 0.587 + blue * 0.114 > 155
    ? "#17202a"
    : "#ffffff";
}

const SOLID_PAPER_FRAMES = new Set<QrFrameStyle>([
  "caption",
  "speech",
  "ribbon",
  "pin-footer",
  "phone",
  "beer-mug",
]);

export function qrPaperColor(
  background: string,
  foreground: string,
  frame: QrFrameStyle = "none",
): string {
  return background === TRANSPARENT_BACKGROUND && SOLID_PAPER_FRAMES.has(frame)
    ? contrastText(foreground)
    : background;
}

const ILLUSTRATED_FRAMES = new Set<QrFrameStyle>([
  "tote-bag",
  "ribbon",
  "pin-footer",
  "phone",
  "pointer-caption",
  "detached-caption",
  "beer-mug",
]);

/** Các mẫu minh hoạ dùng hệ toạ độ 100 đơn vị để path ngắn và dễ đối chiếu. */
function illustratedFrameExtension(
  design: QrDesign,
  size: number,
  frame: QrFrameStyle,
): ExtensionFunction {
  return (svg) => {
    const document = svg.ownerDocument;
    const accent = design.foreground;
    const paper = qrPaperColor(design.background, accent, frame);
    const label = (design.frameText || "QUÉT MÃ QR").trim();
    const accentText = contrastText(accent);
    const [widthRatio, heightRatio] = QR_FRAME_UNITS[frame];
    const widthUnits = widthRatio * 100;
    const heightUnits = heightRatio * 100;
    const bounds = getQrFrameBounds(frame, size);
    const originalNodes = [...svg.childNodes];
    const qrGroup = svgElement(document, "g", { "data-qr-code": "true" });
    originalNodes.forEach((node) => qrGroup.appendChild(node));
    const add = (name: string, attributes: Record<string, string>) =>
      svg.appendChild(svgElement(document, name, attributes));
    const line = (d: string, width = "2.5") =>
      add("path", {
        d,
        fill: "none",
        stroke: accent,
        "stroke-width": width,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      });
    const qrTransform = (x: number, y: number, qrSize: number) =>
      `translate(${x} ${y}) scale(${qrSize / size})`;

    let qr = qrTransform(10, 10, 80);
    let textX = widthUnits / 2;
    let textY = heightUnits - 9;
    let textFill = accentText;

    switch (frame) {
      case "tote-bag":
        add("path", {
          d: "M7 25Q7 20 12 20H88Q93 20 93 25L97 126Q97 135 88 135H12Q3 135 3 126Z",
          fill: paper,
          stroke: accent,
          "stroke-width": "4",
          "stroke-linejoin": "round",
        });
        add("path", {
          d: "M29 21V11L37 3H63L71 11V21H62V13H38V21Z",
          fill: accent,
        });
        add("path", { d: "M4 105H96L97 126Q97 135 88 135H12Q3 135 3 126Z", fill: accent });
        qr = qrTransform(12, 24, 76);
        textY = 121;
        break;
      case "ribbon":
        add("path", { d: "M0 73L13 52H105L118 73L105 94H13Z", fill: accent, "fill-opacity": "0.72" });
        add("rect", { x: "16", y: "0", width: "86", height: "102", rx: "4", fill: accent });
        add("rect", { x: "20", y: "4", width: "78", height: "73", rx: "2", fill: paper });
        qr = qrTransform(25, 8, 68);
        textX = 59;
        textY = 89;
        break;
      case "pin-footer":
        add("rect", { x: "2", y: "0", width: "96", height: "120", rx: "4", fill: accent });
        add("rect", { x: "5", y: "4", width: "90", height: "88", fill: paper });
        add("path", { d: "M44 96L50 88L56 96Z", fill: accent });
        qr = qrTransform(10, 8, 80);
        textY = 108;
        break;
      case "phone":
        add("rect", { width: "100", height: "150", rx: "4", fill: accent });
        add("rect", { x: "4", y: "23", width: "92", height: "105", rx: "4", fill: paper });
        add("circle", { cx: "50", cy: "139", r: "7", fill: paper, stroke: accentText, "stroke-width": "1.5" });
        add("circle", { cx: "43", cy: "12", r: "2", fill: accentText });
        add("rect", { x: "47", y: "10.5", width: "13", height: "3", rx: "1.5", fill: accentText });
        qr = qrTransform(14, 31, 72);
        textY = 117;
        textFill = accent;
        break;
      case "pointer-caption":
        add("rect", { x: "2", y: "0", width: "96", height: "92", rx: "3", fill: paper, stroke: accent, "stroke-width": "3" });
        add("rect", { x: "0", y: "99", width: "100", height: "21", rx: "3", fill: accent });
        add("path", { d: "M43 99L50 91L57 99Z", fill: accent });
        qr = qrTransform(10, 6, 80);
        textY = 110;
        break;
      case "detached-caption":
        add("rect", { x: "2", y: "0", width: "96", height: "94", rx: "3", fill: paper, stroke: accent, "stroke-width": "3" });
        add("rect", { x: "0", y: "101", width: "100", height: "23", rx: "3", fill: accent });
        qr = qrTransform(10, 7, 80);
        textY = 113;
        break;
      case "beer-mug":
        line("M19 45Q10 39 16 27Q16 15 29 14Q38 5 49 13Q62 5 71 15Q84 12 91 23Q97 31 91 45");
        add("rect", { x: "18", y: "42", width: "76", height: "103", rx: "5", fill: accent });
        add("rect", { x: "22", y: "47", width: "68", height: "72", fill: paper });
        line("M94 56H105Q114 56 114 66V99Q114 109 104 109H94", "4");
        qr = qrTransform(28, 53, 56);
        textX = 56;
        textY = 133;
        break;
      default:
        return;
    }

    qrGroup.setAttribute("transform", qr);
    svg.appendChild(qrGroup);
    const text = svgElement(document, "text", {
      "data-qr-caption": "true",
      x: String(textX),
      y: String(textY),
      fill: textFill,
      "text-anchor": "middle",
      "dominant-baseline": "middle",
      "font-family": "Avenir Next, Trebuchet MS, sans-serif",
      "font-size": "4.7",
      "font-weight": "800",
      "data-qr-caption-width": String(frame === "beer-mug" ? 66 : frame === "ribbon" ? 76 : 86),
    });
    text.textContent = label;
    svg.appendChild(text);
    svg.setAttribute("viewBox", `0 0 ${widthUnits} ${heightUnits}`);
    svg.setAttribute("width", String(bounds.width));
    svg.setAttribute("height", String(bounds.height));
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    svg.setAttribute("data-qr-frame", frame);
  };
}

function frameExtension(design: QrDesign, size: number): ExtensionFunction {
  const frame = design.frame ?? "none";
  if (ILLUSTRATED_FRAMES.has(frame))
    return illustratedFrameExtension(design, size, frame);

  return (svg) => {
    if (frame === "none") return;

    const document = svg.ownerDocument;
    const accent = design.foreground;
    const paper = design.background;
    const label = (design.frameText || "QUÉT MÃ QR").trim();
    const textColor = contrastText(accent);
    const originalNodes = [...svg.childNodes];
    const qrGroup = svgElement(document, "g", { "data-qr-code": "true" });
    originalNodes.forEach((node) => qrGroup.appendChild(node));

    let height = size;
    let transform = "";
    if (frame === "caption") {
      height = size * 1.2;
      transform = `translate(${size * 0.05} ${size * 0.05}) scale(0.9)`;
      svg.appendChild(
        svgElement(document, "rect", {
          width: String(size),
          height: String(height),
          rx: String(size * 0.06),
          fill: accent,
        }),
      );
    } else if (frame === "badge") {
      height = size * 1.14;
      transform = `translate(${size * 0.03} ${size * 0.01}) scale(0.94)`;
      svg.appendChild(
        svgElement(document, "rect", {
          width: String(size),
          height: String(height),
          rx: String(size * 0.04),
          fill: paper,
        }),
      );
    } else if (frame === "speech") {
      height = size * 1.24;
      transform = `translate(${size * 0.07} ${size * 0.05}) scale(0.86)`;
      svg.appendChild(
        svgElement(document, "path", {
          d: `M ${size * 0.03} 0 H ${size * 0.97} Q ${size} 0 ${size} ${size * 0.03} V ${size * 1.12} Q ${size} ${size * 1.15} ${size * 0.97} ${size * 1.15} H ${size * 0.62} L ${size * 0.52} ${height} L ${size * 0.46} ${size * 1.15} H ${size * 0.03} Q 0 ${size * 1.15} 0 ${size * 1.12} V ${size * 0.03} Q 0 0 ${size * 0.03} 0 Z`,
          fill: accent,
        }),
      );
    } else {
      height = size * 1.18;
      transform = `translate(0 ${size * 0.18})`;
      svg.appendChild(
        svgElement(document, "rect", {
          width: String(size),
          height: String(height),
          rx: String(size * 0.035),
          fill: paper,
        }),
      );
      svg.appendChild(
        svgElement(document, "path", {
          d: `M ${size * 0.035} 0 H ${size * 0.965} Q ${size} 0 ${size} ${size * 0.035} V ${size * 0.18} H 0 V ${size * 0.035} Q 0 0 ${size * 0.035} 0 Z`,
          fill: accent,
        }),
      );
    }

    qrGroup.setAttribute("transform", transform);
    svg.appendChild(qrGroup);

    if (frame === "badge") {
      svg.appendChild(
        svgElement(document, "rect", {
          x: String(size * 0.16),
          y: String(size * 0.96),
          width: String(size * 0.68),
          height: String(size * 0.14),
          rx: String(size * 0.07),
          fill: accent,
        }),
      );
    }

    const textY =
      frame === "banner"
        ? size * 0.09
        : frame === "badge"
          ? size * 1.03
          : size * 1.095;
    const text = svgElement(document, "text", {
      "data-qr-caption": "true",
      x: String(size / 2),
      y: String(textY),
      fill: textColor,
      "text-anchor": "middle",
      "dominant-baseline": "middle",
      "font-family": "Avenir Next, Trebuchet MS, sans-serif",
      "font-size": String(size * 0.047),
      "font-weight": "800",
      "letter-spacing": String(size * 0.004),
      "data-qr-caption-width": String(size * (frame === "badge" ? 0.6 : 0.86)),
    });
    text.textContent = label;
    svg.appendChild(text);

    svg.setAttribute("viewBox", `0 0 ${size} ${height}`);
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(height));
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    svg.setAttribute("data-qr-frame", frame);
  };
}

let captionFont: Promise<Font> | undefined;

function loadCaptionFont(): Promise<Font> {
  if (captionFont) return captionFont;
  const pending = Promise.all([import("fontkit"), fetch("/fonts/NotoSans-Bold.ttf")]).then(async ([{ create }, response]) => {
    if (!response.ok) throw new Error("qr_caption_font_unavailable");
    return create(new Uint8Array(await response.arrayBuffer()) as Buffer) as Font;
  }).catch(() => { throw new Error("qr_caption_font_unavailable"); });
  captionFont = pending;
  pending.catch(() => { if (captionFont === pending) captionFont = undefined; });
  return pending;
}

function outlineCaptionExtension(font: Font): ExtensionFunction {
  return (svg) => {
    const text = svg.querySelector("text[data-qr-caption]");
    if (!text) return;
    const label = text.textContent ?? "";
    const run = font.layout(label);
    const naturalScale = Number(text.getAttribute("font-size")) / font.unitsPerEm;
    const spacing = Number(text.getAttribute("letter-spacing") ?? 0) / naturalScale;
    const width = run.positions.reduce((total, position) => total + position.xAdvance, 0) + Math.max(0, run.glyphs.length - 1) * spacing;
    const scale = Math.min(naturalScale, Number(text.getAttribute("data-qr-caption-width")) / width);
    const x = Number(text.getAttribute("x")) - width * scale / 2;
    const y = Number(text.getAttribute("y")) + font.capHeight * scale / 2;
    const group = svgElement(svg.ownerDocument, "g", {
      "aria-label": label,
      "data-qr-caption": "true",
      fill: text.getAttribute("fill") ?? "#ffffff",
      transform: `translate(${svgNumber(x)} ${svgNumber(y)}) scale(${svgNumber(scale)} ${svgNumber(-scale)})`,
    });
    let advance = 0;
    run.glyphs.forEach((glyph, index) => {
      const position = run.positions[index]!;
      group.appendChild(svgElement(svg.ownerDocument, "path", {
        d: glyph.path.toSVG(),
        transform: `translate(${svgNumber(advance + position.xOffset)} ${svgNumber(position.yOffset)})`,
      }));
      advance += position.xAdvance + spacing;
    });
    text.replaceWith(group);
  };
}

export async function createStyledQrRenderer({
  data,
  design: designValue,
  size = 300,
  logoUrl,
  backgroundUrl,
  target = "export",
}: {
  data: string;
  design?: Record<string, unknown> | QrDesign | null;
  size?: number;
  logoUrl?: string;
  backgroundUrl?: string;
  target?: RenderTarget;
}): Promise<QrRendererInstance> {
  const design = normalizeQrDesign(designValue, !!backgroundUrl);
  const source = backgroundUrl ?? (design.backgroundFileId
    ? `/api/files/${design.backgroundFileId}`
    : design.backgroundTemplate ? `${qrBackgroundUrl(design.backgroundTemplate)}?v=1254` : undefined);
  // Logo lỗi/404 throw ở đây thay vì để qr-code-styling treo vĩnh viễn (loadImage()
  // của nó không có onerror), nhờ vậy QrCodeRenderer hiện được trạng thái lỗi.
  const logo = logoUrl ? await resolveLogoImage(logoUrl) : undefined;
  const { default: QRCodeStyling } = await import("qr-code-styling");
  const renderer = new QRCodeStyling(qrOptions(data, design, size, !!source, logo));

  // applyExtension chỉ có một slot nên phải gộp. Logo swap phải chạy trước
  // frameExtension vì frame dồn toàn bộ child hiện có vào một <g>.
  const extensions: ExtensionFunction[] = [];
  if (CUSTOM_DOTS.has(design.dots ?? "square"))
    extensions.push(customDotsExtension(design.dots as CustomDotStyle));
  if (CUSTOM_CORNER_SQUARES.has(design.cornerSquare ?? "square"))
    extensions.push(cornerSquareExtension(design.cornerSquare!));
  if (CUSTOM_CORNER_DOTS.has(design.cornerDot ?? "square"))
    extensions.push(cornerDotExtension(design.cornerDot as Exclude<QrCornerDotStyle, "square" | "dot">));
  if (logo?.svgSource)
    extensions.push(
      inlineSvgLogoExtension(logo.svgSource, `qrl${logoSequence++}-`),
    );
  if (source)
    extensions.push(await backgroundExtension(source, design, size, target));
  if (design.frame && design.frame !== "none") {
    extensions.push(frameExtension(design, size));
    extensions.push(outlineCaptionExtension(await loadCaptionFont()));
  }
  renderer.applyExtension((element, options) => {
    for (const extension of extensions) extension(element, options);
    // Repeat the first stop without changing colors so Cairo emits stitched PDF
    // functions; Illustrator can then import linear gradients as editable art.
    for (const gradient of element.querySelectorAll("linearGradient, radialGradient")) {
      const stops = [...gradient.children].filter(node => node.localName === "stop");
      if (stops.length === 2) gradient.insertBefore(stops[0]!.cloneNode(true), stops[0]!);
    }
    // SVG 1.1 converters do not consistently support the CSS transparent color.
    for (const node of element.querySelectorAll('[fill="transparent" i], [stroke="transparent" i]'))
      for (const name of ["fill", "stroke"])
        if (node.getAttribute(name)?.toLowerCase() === TRANSPARENT_BACKGROUND)
          node.setAttribute(name, "none");
  });
  return renderer;
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function qrDownloadFileStem(name: string): string {
  const normalized = name
    .trim()
    .replace(/[đĐ]/g, (letter) => (letter === "đ" ? "d" : "D"))
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `QR-STU_${normalized || "ma_QR"}`;
}

export function createQrDownloadFileName(
  name: string,
  extension: string,
): string {
  return `${qrDownloadFileStem(name)}.${extension}`;
}

async function rasterizeSvg(
  svgBlob: Blob,
  size: number,
  format: "png" | "jpeg" | "jpg",
): Promise<Blob> {
  const url = URL.createObjectURL(svgBlob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas_context_unavailable");
    if (format === "jpg" || format === "jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    const scale = Math.min(size / image.naturalWidth, size / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
    const mimeType = format === "png" ? "image/png" : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mimeType, 0.94),
    );
    if (!blob) throw new Error("qr_rasterize_failed");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function printSvg(
  svgBlob: Blob,
  name: string,
  printWindow: Window | null,
) {
  if (!printWindow) throw new Error("qr_print_popup_blocked");
  printWindow.opener = null;
  printWindow.document.title = name;
  printWindow.document.body.style.margin = "0";
  printWindow.document.body.style.display = "grid";
  printWindow.document.body.style.placeItems = "center";
  const image = printWindow.document.createElement("img");
  const url = URL.createObjectURL(svgBlob);
  image.src = url;
  image.alt = name;
  image.style.width = "100vmin";
  image.style.height = "100vmin";
  printWindow.document.body.appendChild(image);
  try {
    await image.decode();
    printWindow.focus();
    printWindow.print();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function downloadStyledQr({
  data,
  design,
  logoUrl,
  name,
  format,
  size = 1024,
  tier,
  workspaceId,
  qrId,
}: {
  data: string;
  design?: Record<string, unknown> | QrDesign | null;
  logoUrl?: string;
  name: string;
  format: QrDownloadFormat;
  size?: number;
  tier: Tier;
  workspaceId?: string;
  qrId?: string;
}): Promise<"eps_transparency_flattened" | undefined> {
  assertDownloadAllowed(tier, format, size);
  const printWindow = format === "print" ? window.open("", "_blank") : null;
  const renderer = await createStyledQrRenderer({
    data,
    design,
    logoUrl,
    size,
    target: format === "eps" ? "eps" : "export",
  });
  const raw = await renderer.getRawData("svg");
  if (!(raw instanceof Blob)) throw new Error("qr_svg_unavailable");
  const fileName = qrDownloadFileStem(name);
  const svg = new Blob([normalizeQrSvgSize(await raw.text(), size)], {
    type: "image/svg+xml;charset=utf-8",
  });
  if (format === "svg") {
    downloadBlob(svg, createQrDownloadFileName(name, "svg"));
    return;
  }
  if (format === "print") {
    await printSvg(svg, fileName, printWindow);
    return;
  }
  if (format === "pdf" || format === "eps") {
    if (!workspaceId || !qrId) throw new Error("qr_export_context_missing");
    const response = await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/qr/${encodeURIComponent(qrId)}/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format, size, svg: await svg.text() }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(typeof body?.error === "string" ? body.error : "qr_export_failed");
    }
    downloadBlob(await response.blob(), createQrDownloadFileName(name, format));
    return response.headers.get("X-QR-Export-Warning") === "eps_transparency_flattened" ? "eps_transparency_flattened" : undefined;
  }
  const rasterFormat = format === "png" ? "png" : "jpeg";
  const raster = await rasterizeSvg(svg, size, rasterFormat);
  const extension = format === "jpg" ? "jpg" : format;
  downloadBlob(raster, createQrDownloadFileName(name, extension));
}
