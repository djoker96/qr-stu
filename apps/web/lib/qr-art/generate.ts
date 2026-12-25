import type { Db } from "@qr/db";
import sharp from "sharp";
import { getRedis } from "../redis";
import { completeArt } from "./jobs";
import { editArtImage, unlockCredential } from "./provider";
import { renderArtQr } from "./render";
import { ART_MAX_BYTES, ART_SIZE, type ArtStyle } from "./shared";
import type { Provider } from "./models";

type Task = { id: string; userId: string; url: string; style: ArtStyle; blend: number; provider: Provider };
const expiresIn = 600;
export const resultKey = (userId: string, id: string) => `qr-art:result:${userId}:${id}`;

function raster(data: Buffer) {
  // Keep SVG/XML, animated images and oversized rasters out of the image pipeline.
  const type = data.toString("ascii", 0, 4);
  const allowed = (data[0] === 255 && data[1] === 216 && data[2] === 255)
    || (data[0] === 137 && type.slice(1) === "PNG")
    || (type === "RIFF" && data.toString("ascii", 8, 12) === "WEBP");
  if (!allowed) throw new Error("invalid_image");
  return sharp(data, { limitInputPixels: 24_000_000, failOn: "error" }).autoOrient().flatten({ background: "white" });
}

export async function normalizeUpload(encoded: string) {
  try {
    const data = Buffer.from(encoded, "base64");
    if (!data.length || data.length > ART_MAX_BYTES) return null;
    const image = raster(data);
    const meta = await image.metadata();
    if ((meta.pages ?? 1) !== 1 || !["png", "webp", "jpeg"].includes(meta.format)) return null;
    return await image.resize(1024, 1024).png().toBuffer();
  } catch { return null; }
}

async function cacheResult(key: string, value: string) {
  await (await getRedis()).set(key, value, { EX: expiresIn });
}

// Only a cropped source and a style reach the vendor. The URL stays here.
// Persist a short-lived, owner-scoped PNG before finalising the reservation.
export async function finishGeneration(db: Db, task: Task, encryptedKey: string, source: Buffer,
  save = cacheResult, generate = editArtImage) {
  const { id, provider, style, url, blend, userId } = task;
  try {
    const image = await generate(provider, unlockCredential(provider, encryptedKey), style, source);
    const base = await raster(image).resize(ART_SIZE, ART_SIZE).toColourspace("srgb").ensureAlpha().png().toBuffer();
    const data = await sharp(base).ensureAlpha().raw().toBuffer();
    const result = renderArtQr({ source: new Uint8ClampedArray(data), blend, url, style: null });
    if (!result.ok) throw new Error("unreadable");
    const png = await sharp(result.pixels, { raw: { width: ART_SIZE, height: ART_SIZE, channels: 4 } }).png().toBuffer();
    await save(resultKey(userId, id), JSON.stringify({ base: base.toString("base64"), png: png.toString("base64") }));
    if (await completeArt(db, userId, id, "success")) return;
  } catch {
    // Never log image data, user URLs, provider responses or credentials.
  }
  await completeArt(db, userId, id, "failed");
}
