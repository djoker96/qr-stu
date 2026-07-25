import type { QrDesign } from "@qr/qr-core";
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

  const eps = `%!PS-Adobe-3.0 EPSF-3.0
%%Creator: xQRcode
%%DocumentData: Clean7Bit
%%BoundingBox: 0 0 ${size} ${size}
%%HiResBoundingBox: 0 0 ${size} ${size}
%%LanguageLevel: 2
%%Pages: 1
%%EndComments
gsave
${postscriptColor(design.background)} setrgbcolor
0 0 ${size} ${size} rectfill
${postscriptColor(design.foreground)} setrgbcolor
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

function qrOptions(
  data: string,
  design: QrDesign,
  size: number,
  logoUrl?: string,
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
    image: logoUrl || undefined,
    qrOptions: { errorCorrectionLevel: "H" },
    imageOptions: {
      saveAsBlob: true,
      hideBackgroundDots: true,
      imageSize: design.logoSize ?? 0.22,
      margin: size * 0.012,
      crossOrigin: "anonymous",
    },
    dotsOptions: { type: design.dots, ...colorOptions },
    cornersSquareOptions: { type: design.cornerSquare, ...colorOptions },
    cornersDotOptions: { type: design.cornerDot, ...colorOptions },
    backgroundOptions: { color: design.background },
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

export function contrastText(hex: string): string {
  const value = hex.replace("#", "");
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return red * 0.299 + green * 0.587 + blue * 0.114 > 155
    ? "#17202a"
    : "#ffffff";
}

function frameExtension(design: QrDesign, size: number): ExtensionFunction {
  return (svg) => {
    const frame = design.frame ?? "none";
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
  const { default: QRCodeStyling } = await import("qr-code-styling");
  const renderer = new QRCodeStyling(qrOptions(data, design, size, logoUrl));
  if (design.frame && design.frame !== "none")
    renderer.applyExtension(frameExtension(design, size));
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
  return `xQRcode_${normalized || "ma_QR"}`;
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
}: {
  data: string;
  design?: Record<string, unknown> | QrDesign | null;
  logoUrl?: string;
  name: string;
  format: QrDownloadFormat;
  size?: number;
}) {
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
