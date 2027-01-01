import { ART_MAX_BYTES, ART_SIZE, type ArtInput, type ArtResult } from "./shared";

export type Crop = { x: number; y: number; zoom: number };
export const centered: Crop = { x: 50, y: 50, zoom: 100 };
export type Photo = { src: string; width: number; height: number };

export async function readPhoto(file: File): Promise<Photo> {
  if (file.size > ART_MAX_BYTES || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("image");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = String.fromCharCode(...bytes);
  if (!(bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) &&
      !(bytes[0] === 137 && signature.slice(1, 4) === "PNG") &&
      !(signature.startsWith("RIFF") && signature.slice(8, 12) === "WEBP")) throw new Error("image");
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("image");
    return { src, width: img.naturalWidth, height: img.naturalHeight };
  } catch {
    URL.revokeObjectURL(src);
    throw new Error("image");
  }
}

export async function cropImage(src: string, crop: Crop) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = ART_SIZE;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("image");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, ART_SIZE, ART_SIZE);
  const w = img.naturalWidth, h = img.naturalHeight;
  const side = Math.min(w, h) * 100 / crop.zoom;
  ctx.drawImage(img, (w - side) * crop.x / 100, (h - side) * crop.y / 100, side, side, 0, 0, ART_SIZE, ART_SIZE);
  return ctx;
}

async function compose(input: ArtInput, signal: AbortSignal) {
  if (typeof Worker === "undefined") return (await import("./render")).renderArtQr(input);
  const worker = new Worker(new URL("./art.worker.ts", import.meta.url), { type: "module" });
  try {
    return await new Promise<ArtResult>((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      worker.onmessage = (event: MessageEvent<ArtResult>) => resolve(event.data);
      worker.onerror = () => reject(new Error("render"));
      worker.postMessage(input, [input.source.buffer]);
    });
  } finally {
    worker.terminate();
  }
}

export async function renderPreview(src: string, crop: Crop, options: Omit<ArtInput, "source">, signal: AbortSignal) {
  const ctx = await cropImage(src, crop);
  signal.throwIfAborted();
  const source = ctx.getImageData(0, 0, ART_SIZE, ART_SIZE).data;
  const result = await compose({ ...options, source }, signal);
  if (!result.ok) return { error: result.error };
  ctx.putImageData(new ImageData(result.pixels, ART_SIZE, ART_SIZE), 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => ctx.canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("image");
  return { blob };
}

export function saveArt(src: string) {
  const anchor = document.createElement("a");
  anchor.href = src;
  anchor.download = "qr-stu-art.png";
  anchor.click();
}
