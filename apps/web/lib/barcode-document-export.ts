export function rasterEps(width: number, height: number, pixels: Uint8ClampedArray): string {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 || width * height > 4_000_000 || pixels.length !== width * height * 4) throw new Error("invalid_eps_image");
  const lines: string[] = [];
  let line = "";
  for (let index = 0; index < pixels.length; index += 4) {
    for (let channel = 0; channel < 3; channel++) line += pixels[index + channel]!.toString(16).padStart(2, "0");
    if (line.length >= 72) { lines.push(line); line = ""; }
  }
  if (line) lines.push(line);
  const pointWidth = Math.ceil(width * .24);
  const pointHeight = Math.ceil(height * .24);
  return `%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 ${pointWidth} ${pointHeight}\n%%Creator: QR STUDIO\n%%LanguageLevel: 2\n%%EndComments\ngsave\n${pointWidth} ${pointHeight} scale\n/picstr ${width * 3} string def\n${width} ${height} 8 [${width} 0 0 -${height} 0 ${height}]\n{currentfile picstr readhexstring pop} false 3 colorimage\n${lines.join("\n")}\ngrestore\nshowpage\n%%EOF\n`;
}

/** A lossless RGB image PDF. It needs no font engine, worker or remote service. */
export function rasterPdf(width: number, height: number, pixels: Uint8ClampedArray): Blob {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 || width * height > 4_000_000 || pixels.length !== width * height * 4) throw new Error("invalid_pdf_image");
  const rgb = new Uint8Array(width * height * 3);
  for (let source = 0, target = 0; source < pixels.length; source += 4) {
    rgb[target++] = pixels[source]!;
    rgb[target++] = pixels[source + 1]!;
    rgb[target++] = pixels[source + 2]!;
  }
  const encoder = new TextEncoder();
  const chunks: BlobPart[] = [];
  const offsets = [0];
  let byteLength = 0;
  function append(value: string | Uint8Array<ArrayBuffer>) {
    const bytes = typeof value === "string" ? encoder.encode(value) : value;
    chunks.push(bytes);
    byteLength += bytes.byteLength;
  }
  function object(number: number, contents: string) {
    offsets[number] = byteLength;
    append(`${number} 0 obj\n${contents}\nendobj\n`);
  }
  const pointWidth = width * .24;
  const pointHeight = height * .24;
  const drawing = `q\n${pointWidth} 0 0 ${pointHeight} 0 0 cm\n/Barcode Do\nQ\n`;
  append("%PDF-1.4\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pointWidth} ${pointHeight}] /Resources << /XObject << /Barcode 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = byteLength;
  append(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length ${rgb.byteLength} >>\nstream\n`);
  append(rgb);
  append("\nendstream\nendobj\n");
  object(5, `<< /Length ${encoder.encode(drawing).byteLength} >>\nstream\n${drawing}endstream`);
  const crossReference = byteLength;
  append(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${crossReference}\n%%EOF\n`);
  return new Blob(chunks, { type: "application/pdf" });
}

export async function barcodeDocumentBlob(canvas: HTMLCanvasElement, format: "pdf" | "eps"): Promise<Blob> {
  const pixels = canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data;
  if (!pixels) throw new Error("canvas_unavailable");
  return format === "pdf" ? rasterPdf(canvas.width, canvas.height, pixels) : new Blob([rasterEps(canvas.width, canvas.height, pixels)], { type: "application/postscript" });
}
