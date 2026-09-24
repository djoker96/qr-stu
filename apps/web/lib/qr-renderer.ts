import type { QrCornerDotStyle, QrCornerSquareStyle, QrDesign, QrDotStyle, QrFrameStyle } from "@qr/qr-core";
import { allowsValue, PLANS, type Tier } from "@qr/billing-core/plans";
import type { ExtensionFunction, Options } from "qr-code-styling";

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

export interface DownloadOption<T> {
  value: T;
  label: string;
  locked: boolean;
}

/**
 * Định dạng / kích thước xuất file theo gói. UI hiện ĐỦ mọi option — cái ngoài gói
 * trả `locked: true` để khoá kèm nhãn PRO, thay vì ẩn đi (user không biết còn gì phía trên).
 * Tải chạy hoàn toàn client-side nên đây là điểm chặn duy nhất — không có endpoint server để gate.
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

const textEncoder = new TextEncoder();

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((total, part) => total + part.byteLength, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.byteLength;
  }
  return result;
}

function ascii(value: string): Uint8Array {
  return textEncoder.encode(value);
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

export function createJpegPdf(jpeg: Uint8Array, size: number): Blob {
  const header = ascii("%PDF-1.4\n%âãÏÓ\n");
  const parts: Uint8Array[] = [header];
  const offsets = [0];
  let length = header.byteLength;

  function addObject(index: number, body: Uint8Array | string) {
    offsets[index] = length;
    const object = concatBytes([
      ascii(`${index} 0 obj\n`),
      typeof body === "string" ? ascii(body) : body,
      ascii("\nendobj\n"),
    ]);
    parts.push(object);
    length += object.byteLength;
  }

  addObject(1, "<< /Type /Catalog /Pages 2 0 R >>");
  addObject(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  addObject(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${size} ${size}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
  );
  addObject(
    4,
    concatBytes([
      ascii(
        `<< /Type /XObject /Subtype /Image /Width ${size} /Height ${size} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.byteLength} >>\nstream\n`,
      ),
      jpeg,
      ascii("\nendstream"),
    ]),
  );
  const drawing = `q\n${size} 0 0 ${size} 0 0 cm\n/Im0 Do\nQ`;
  addObject(
    5,
    `<< /Length ${ascii(drawing).byteLength} >>\nstream\n${drawing}\nendstream`,
  );

  const xrefOffset = length;
  const xref = ["xref", "0 6", "0000000000 65535 f "];
  for (let index = 1; index <= 5; index += 1)
    xref.push(`${String(offsets[index]!).padStart(10, "0")} 00000 n `);
  xref.push(
    "trailer",
    "<< /Size 6 /Root 1 0 R >>",
    "startxref",
    String(xrefOffset),
    "%%EOF",
  );
  parts.push(ascii(`${xref.join("\n")}\n`));

  const pdf = concatBytes(parts);
  return new Blob([pdf.buffer as ArrayBuffer], { type: "application/pdf" });
}

function postscriptColor(hex: string): string {
  const value = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : "000000";
  return [0, 2, 4]
    .map((offset) => svgNumber(Number.parseInt(value.slice(offset, offset + 2), 16) / 255))
    .join(" ");
}

export async function createVectorQrEps({
  data,
  design: designValue,
  size,
}: {
  data: string;
  design?: Record<string, unknown> | QrDesign | null;
  size: number;
}): Promise<Blob> {
  const design = normalizeQrDesign(designValue);
  const { create } = await import("qrcode");
  const qr = create(data.trim() || "https://example.com", {
    errorCorrectionLevel: "H",
  });
  const count = qr.modules.size;
  const margin = ((design.margin ?? 8) / 300) * size;
  const moduleSize = (size - margin * 2) / count;
  const vectorShapes: string[] = [];
  const roundDots = design.dots === "dots";

  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      if (!qr.modules.get(row, column)) continue;
      const x = margin + column * moduleSize;
      const y = size - margin - (row + 1) * moduleSize;
      if (roundDots) {
        const radius = moduleSize / 2;
        vectorShapes.push(
          `newpath ${svgNumber(x + radius)} ${svgNumber(y + radius)} ${svgNumber(radius)} 0 360 arc closepath fill`,
        );
      } else {
        vectorShapes.push(
          `${svgNumber(x)} ${svgNumber(y)} ${svgNumber(moduleSize)} ${svgNumber(moduleSize)} rectfill`,
        );
      }
    }
  }

  // Nền trong suốt = không paint gì: EPS chưa tô vẫn trong suốt khi đặt vào
  // InDesign/Illustrator. postscriptColor() sẽ trả về đen cho "transparent".
  const backgroundFill =
    design.background === TRANSPARENT_BACKGROUND
      ? ""
      : `${postscriptColor(design.background)} setrgbcolor\n0 0 ${size} ${size} rectfill\n`;

  const eps = `%!PS-Adobe-3.0 EPSF-3.0
%%Creator: QR-stu.com
%%DocumentData: Clean7Bit
%%BoundingBox: 0 0 ${size} ${size}
%%HiResBoundingBox: 0 0 ${size} ${size}
%%LanguageLevel: 2
%%Pages: 1
%%EndComments
gsave
${backgroundFill}${postscriptColor(design.foreground)} setrgbcolor
${vectorShapes.join("\n")}
grestore
showpage
%%EOF
`;
  return new Blob([eps], { type: "application/postscript" });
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
): QrDesign {
  const design = value ?? {};
  return {
    ...DEFAULT_QR_DESIGN,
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

/**
 * id và class trong SVG là document-global — `<svg>` lồng KHÔNG tạo scope mới. Logo
 * dùng `id="a"` hoặc `.cls-1` (convention Illustrator) sẽ đè gradient/clipPath của
 * mã QR. Prefix trên text trước khi parse nên bao được cả selector trong `<style>`.
 *
 * Giới hạn đã biết: `<style>` của logo dùng selector theo tên phần tử (`path{…}`)
 * vẫn rò sang QR. Lối thoát là export lại logo không kèm `<style>`, hoặc dùng PNG.
 */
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
  const response = await fetch(logoUrl);
  if (!response.ok) throw new Error("qr_logo_unavailable");
  const blob = await response.blob();
  const head = await blob.slice(0, 256).text();
  // Ảnh raster: giữ nguyên đường cũ (saveAsBlob nhúng thành data URL để file SVG
  // xuất ra tự chứa, không trỏ về /api/files/...).
  if (!/^\s*(?:<\?xml|<!doctype\s+svg|<svg)/i.test(head))
    return { image: logoUrl, saveAsBlob: true };

  const sized = sizeSvgLogo(await blob.text(), LOGO_MEASURE_PX);
  return {
    // encodeURIComponent thay vì btoa: btoa vỡ với UTF-8 (logo có chữ tiếng Việt).
    image: `data:image/svg+xml,${encodeURIComponent(sized)}`,
    // QRSVG constructor set _imageUri = options.image, nên saveAsBlob: false giữ
    // đúng data URI này thay vì XHR lại.
    saveAsBlob: false,
    svgSource: sized,
  };
}

/** Đếm riêng từng lần render để hai mã QR trên cùng trang không đụng id nhau. */
let logoSequence = 0;

/**
 * Thay `<image>` mà qr-code-styling sinh ra bằng `<svg>` lồng thật, giữ đúng
 * x/y/width/height nó đã tính (kèm hideBackgroundDots). Nhờ vậy file SVG xuất ra là
 * vector mở được trong Illustrator/Inkscape, còn PNG/JPEG/PDF/in vẫn rasterize được
 * vì `<svg>` lồng không phải external resource.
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
    placeholder.replaceWith(logo);
  };
}

function qrOptions(
  data: string,
  design: QrDesign,
  size: number,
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

  return {
    type: "svg",
    width: size,
    height: size,
    margin: ((design.margin ?? 8) / 300) * size,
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
      color: qrPaperColor(design.background, design.foreground, design.frame),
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

function cornerSquareExtension(style: QrCornerSquareStyle): ExtensionFunction {
  return (svg) => {
    const roundedRect = (x: number, y: number, size: number, radius: number) =>
      `M${x + radius} ${y}H${x + size - radius}A${radius} ${radius} 0 0 1 ${x + size} ${y + radius}V${y + size - radius}A${radius} ${radius} 0 0 1 ${x + size - radius} ${y + size}H${x + radius}A${radius} ${radius} 0 0 1 ${x} ${y + size - radius}V${y + radius}A${radius} ${radius} 0 0 1 ${x + radius} ${y}Z`;
    const leaf = (x: number, y: number, size: number, radius: number) =>
      `M${x} ${y}H${x + size - radius}A${radius} ${radius} 0 0 1 ${x + size} ${y + radius}V${y + size}H${x + radius}A${radius} ${radius} 0 0 1 ${x} ${y + size - radius}Z`;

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
        `${shape(x, y, size, radius)}${shape(innerX, innerY, innerSize, innerRadius)}`,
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
        add("path", { d: "M0 73L13 52H105L118 73L105 94H13Z", fill: accent, opacity: "0.72" });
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
      x: String(textX),
      y: String(textY),
      fill: textFill,
      "text-anchor": "middle",
      "dominant-baseline": "middle",
      "font-family": "Avenir Next, Trebuchet MS, sans-serif",
      "font-size": "4.7",
      "font-weight": "800",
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
      x: String(size / 2),
      y: String(textY),
      fill: textColor,
      "text-anchor": "middle",
      "dominant-baseline": "middle",
      "font-family": "Avenir Next, Trebuchet MS, sans-serif",
      "font-size": String(size * 0.047),
      "font-weight": "800",
      "letter-spacing": String(size * 0.004),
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

export async function createStyledQrRenderer({
  data,
  design: designValue,
  size = 300,
  logoUrl,
}: {
  data: string;
  design?: Record<string, unknown> | QrDesign | null;
  size?: number;
  logoUrl?: string;
}): Promise<QrRendererInstance> {
  const design = normalizeQrDesign(designValue);
  // Logo lỗi/404 throw ở đây thay vì để qr-code-styling treo vĩnh viễn (loadImage()
  // của nó không có onerror), nhờ vậy QrCodeRenderer hiện được trạng thái lỗi.
  const logo = logoUrl ? await resolveLogoImage(logoUrl) : undefined;
  const { default: QRCodeStyling } = await import("qr-code-styling");
  const renderer = new QRCodeStyling(qrOptions(data, design, size, logo));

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
  if (design.frame && design.frame !== "none")
    extensions.push(frameExtension(design, size));
  if (extensions.length)
    renderer.applyExtension((element, options) => {
      for (const extension of extensions) extension(element, options);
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
}: {
  data: string;
  design?: Record<string, unknown> | QrDesign | null;
  logoUrl?: string;
  name: string;
  format: QrDownloadFormat;
  size?: number;
  tier: Tier;
}) {
  assertDownloadAllowed(tier, format, size);
  const printWindow = format === "print" ? window.open("", "_blank") : null;
  if (format === "eps") {
    const eps = await createVectorQrEps({ data, design, size });
    downloadBlob(eps, createQrDownloadFileName(name, "eps"));
    return;
  }
  const renderer = await createStyledQrRenderer({
    data,
    design,
    logoUrl,
    size,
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
  const rasterFormat = format === "png" ? "png" : "jpeg";
  const raster = await rasterizeSvg(svg, size, rasterFormat);
  if (format === "pdf") {
    const bytes = new Uint8Array(await raster.arrayBuffer());
    downloadBlob(
      createJpegPdf(bytes, size),
      createQrDownloadFileName(name, "pdf"),
    );
    return;
  }
  const extension = format === "jpg" ? "jpg" : format;
  downloadBlob(raster, createQrDownloadFileName(name, extension));
}
