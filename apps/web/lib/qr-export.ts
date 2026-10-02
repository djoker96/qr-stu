import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { normalizeQrSvgSize, QR_DOWNLOAD_SIZES } from "./qr-renderer.ts";

export const MAX_QR_EXPORT_BYTES = 15 * 1024 * 1024;
export type QrVectorFormat = "pdf" | "eps";
export type QrExportWarning = "eps_transparency_flattened";

export class QrExportError extends Error {
  constructor(public code: string, public status = 400) {
    super(code);
    this.name = "QrExportError";
  }
}

export async function readQrExportRequest(req: Request): Promise<{ format: QrVectorFormat; size: number; svg: string }> {
  if (Number(req.headers.get("content-length")) > MAX_QR_EXPORT_BYTES)
    throw new QrExportError("qr_export_too_large", 413);
  const reader = req.body?.getReader();
  if (!reader) throw new QrExportError("qr_export_invalid");
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_QR_EXPORT_BYTES) {
        await reader.cancel();
        throw new QrExportError("qr_export_too_large", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  let body: { format?: unknown; size?: unknown; svg?: unknown } | null;
  try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new QrExportError("qr_export_invalid"); }
  if (!body || (body.format !== "pdf" && body.format !== "eps") ||
      !QR_DOWNLOAD_SIZES.includes(body.size as (typeof QR_DOWNLOAD_SIZES)[number]) ||
      typeof body.svg !== "string" || !body.svg)
    throw new QrExportError("qr_export_invalid");
  return { format: body.format, size: body.size as number, svg: body.svg };
}

const runFile = promisify(execFile);
const SVG_NS = "http://www.w3.org/2000/svg";
const SVG_ELEMENTS = [
  "svg", "g", "defs", "clipPath", "linearGradient", "radialGradient", "stop",
  "path", "rect", "circle", "ellipse", "line", "polygon", "polyline", "image",
  "use", "symbol", "text", "tspan", "title", "desc", "pattern", "mask", "filter",
  "feBlend", "feColorMatrix", "feComponentTransfer", "feComposite", "feConvolveMatrix",
  "feDiffuseLighting", "feDisplacementMap", "feDistantLight", "feDropShadow", "feFlood",
  "feFuncR", "feFuncG", "feFuncB", "feFuncA", "feGaussianBlur", "feImage", "feMerge",
  "feMergeNode", "feMorphology", "feOffset", "fePointLight", "feSpecularLighting",
  "feSpotLight", "feTile", "feTurbulence",
];
const invalidElements = `//*[namespace-uri()!='${SVG_NS}' or not(${SVG_ELEMENTS.map(name => `local-name()='${name}'`).join(" or ")})]`;
const invalidAttributes = "//@*[local-name()='style' or local-name()='base' or starts-with(translate(local-name(),'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz'),'on') or (namespace-uri()!='' and not(namespace-uri()='http://www.w3.org/1999/xlink' and local-name()='href') and not(namespace-uri()='http://www.w3.org/XML/1998/namespace' and local-name()='space'))]";

function xmlValue(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity: string) => {
    if (entity.startsWith("#")) return String.fromCodePoint(parseInt(entity.slice(entity[1] === "x" ? 2 : 1), entity[1] === "x" ? 16 : 10));
    return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" } as Record<string, string>)[entity]!;
  });
}

async function validateSvg(path: string, signal: AbortSignal): Promise<{ source: string; alpha: boolean }> {
  // xmllint validates XML before inspecting decoded attributes; regex alone misses
  // numeric entities and namespaced href/onload aliases.
  const query = `concat(name(/*),'|',namespace-uri(/*),'|',string(/*/@viewBox),'|',count(${invalidElements} | ${invalidAttributes}),'|',count(//*))`;
  const { stdout } = await runFile("xmllint", ["--nonet", "--xpath", query, path], { signal, maxBuffer: MAX_QR_EXPORT_BYTES });
  const [root, namespace, viewBox, invalid, count] = stdout.trim().split("|");
  const dimensions = viewBox?.trim().split(/[\s,]+/).map(Number);
  if (root !== "svg" || namespace !== SVG_NS || invalid !== "0" || Number(count) > 100_000 ||
      dimensions?.length !== 4 || dimensions.some(value => !Number.isFinite(value)) || dimensions[2]! <= 0 || dimensions[3]! <= 0)
    throw new QrExportError("qr_export_invalid");

  const { stdout: attributes } = await runFile("xmllint", ["--nonet", "--xpath", "//@*", path], { signal, maxBuffer: MAX_QR_EXPORT_BYTES });
  let alpha = false;
  for (const match of attributes.matchAll(/\s([\w:.-]+)="([^"]*)"/g)) {
    const name = match[1]!.split(":").at(-1)!;
    const value = xmlValue(match[2]!).trim();
    // Captions and renderer metadata are text, not resource references.
    if (name === "aria-label" || name.startsWith("data-")) continue;
    if (["href", "src"].includes(name)) {
      const fragment = /^#[A-Za-z_][\w:.-]*$/.test(value);
      const bitmap = /^data:image\/(png|jpe?g|webp|gif);base64,([a-z0-9+/]+={0,2})$/i.exec(value);
      if (!fragment && !bitmap) throw new QrExportError("qr_export_invalid");
      if (bitmap) {
        const bytes = Buffer.from(bitmap[2]!, "base64");
        const mime = bitmap[1]!.toLowerCase();
        const valid = mime === "png" ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && bytes.subarray(12, 16).toString() === "IHDR" && bytes.length >= 33 && bytes.readUInt32BE(16) <= 8192 && bytes.readUInt32BE(20) <= 8192
          : /jpe?g/.test(mime) ? bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
          : mime === "gif" ? /^GIF8[79]a$/.test(bytes.subarray(0, 6).toString())
          : bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP";
        if (!valid) throw new QrExportError("qr_export_invalid");
        if (mime === "png" ? [4, 6].includes(bytes[25]!) || bytes.includes(Buffer.from("tRNS")) : !/jpe?g/.test(mime)) alpha = true;
      }
    }
    if (/url\s*\(|\\/i.test(value) && !/^url\(["']?#[\w:.-]+["']?\)$/.test(value))
      throw new QrExportError("qr_export_invalid");
    if (name.endsWith("opacity") && Number.parseFloat(value) < 1) alpha = true;
    if (/rgba\(|hsla\(|^#[0-9a-f]{8}$|^transparent$/i.test(value)) alpha = true;
    if (name === "filter" && value !== "none") alpha = true;
  }
  const { stdout: source } = await runFile("xmllint", ["--nonet", "--xpath", "/*", path], { signal, maxBuffer: MAX_QR_EXPORT_BYTES });
  return { source, alpha };
}

// ponytail: per-process limit; use a shared worker queue if export throughput grows.
let activeExports = 0;

export async function createQrVectorExport({ svg, format, size, background = "#ffffff" }: {
  svg: string;
  format: QrVectorFormat;
  size: number;
  background?: string;
}): Promise<{ bytes: Buffer; warning?: QrExportWarning }> {
  if (!["pdf", "eps"].includes(format) || !QR_DOWNLOAD_SIZES.includes(size as (typeof QR_DOWNLOAD_SIZES)[number]))
    throw new QrExportError("qr_export_invalid");
  if (Buffer.byteLength(svg) > MAX_QR_EXPORT_BYTES) throw new QrExportError("qr_export_too_large", 413);
  if (/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(svg)) throw new QrExportError("qr_export_invalid");
  if (activeExports >= 2) throw new QrExportError("qr_export_busy", 429);
  activeExports++;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  let directory: string | undefined;
  try {
    directory = await mkdtemp(join(tmpdir(), "qr-export-"));
    const input = join(directory, "input.svg");
    const output = join(directory, `output.${format}`);
    await writeFile(input, svg, { mode: 0o600 });
    const validated = await validateSvg(input, controller.signal);
    let source = normalizeQrSvgSize(validated.source, size).replace(/(<svg\b[^>]*\swidth=")[^"]*"/, `$1${size}pt"`).replace(/(<svg\b[^>]*\sheight=")[^"]*"/, `$1${size}pt"`);
    const warning = format === "eps" && (validated.alpha || background === "transparent") ? "eps_transparency_flattened" : undefined;
    if (warning) {
      const [x, y, width, height] = source.match(/<svg\b[^>]*\sviewBox="([^"]*)"/)![1]!.trim().split(/[\s,]+/).map(Number);
      const color = /^#[0-9a-f]{6}$/i.test(background) ? background : "#ffffff";
      source = source.replace(/(<svg\b[^>]*>)/, `$1<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${color}"/>`);
    }
    await writeFile(input, source, { mode: 0o600 });
    await runFile("inkscape", [input, "--export-area-page", "--export-text-to-path", `--export-type=${format}`, `--export-filename=${output}`, ...(format === "eps" ? ["--export-ps-level=3"] : ["--export-pdf-version=1.4"])], {
      signal: controller.signal, maxBuffer: 1024 * 1024,
    });
    if ((await stat(output)).size > MAX_QR_EXPORT_BYTES) throw new QrExportError("qr_export_too_large", 413);
    let bytes = await readFile(output);
    if (!(format === "pdf" ? bytes.subarray(0, 5).toString() === "%PDF-" : bytes.subarray(0, 80).toString().includes("EPSF")))
      throw new QrExportError("qr_export_failed", 500);
    if (format === "eps" && [...bytes.toString().matchAll(/% Fallback Image: x=(-?[\d.]+) y=(-?[\d.]+) w=([\d.]+) h=([\d.]+)/g)].some(match => Number(match[1]) <= 0 && Number(match[2]) <= 0 && Number(match[3]) >= size && Number(match[4]) >= size))
      throw new QrExportError("qr_export_failed", 500);
    // Cairo uses painted bounds for EPS even with --export-area-page. Keep the
    // existing square page when the artwork has transparent margins.
    if (format === "eps") bytes = Buffer.from(bytes.toString().replace(/^%%(?:HiResBoundingBox|BoundingBox|PageBoundingBox):.*$/gm, line => `${line.split(":")[0]}: 0 0 ${size} ${size}`));
    return { bytes, warning };
  } catch (error) {
    if (error instanceof QrExportError) throw error;
    const failure = error as NodeJS.ErrnoException;
    if (controller.signal.aborted) throw new QrExportError("qr_export_timeout", 504);
    if (failure.code === "ENOENT" && ["inkscape", "xmllint"].includes(failure.path ?? ""))
      throw new QrExportError("qr_export_converter_unavailable", 503);
    if (failure.message?.includes("xmllint")) throw new QrExportError("qr_export_invalid");
    throw new QrExportError("qr_export_failed", 500);
  } finally {
    clearTimeout(timeout);
    activeExports--;
    if (directory) await rm(directory, { recursive: true, force: true });
  }
}
