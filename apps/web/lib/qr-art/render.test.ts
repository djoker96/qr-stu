import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { ART_STYLES, ART_THEMES } from "./shared";
import { describe, expect, test } from "bun:test";
import jsQR from "jsqr";
import { renderArtQr } from "./render";
import { stylePixels } from "./style";

const url = "https://example.org/đào?src=ứng-dụng&x=01#section";

async function theme(name: string) {
  const input = new URL(`../../public/marketing/home/qr-art/${name}.webp`, import.meta.url);
  return new Uint8ClampedArray(await sharp(fileURLToPath(input)).ensureAlpha().raw().toBuffer());
}

// Correlation of light and shade between the artwork and its picture, over the
// ellipse where the subject sits: 1 is a perfect copy, 0 is unrelated.
async function likeness(pixels: Uint8ClampedArray, picture: Uint8ClampedArray) {
  let left = 0;
  while (pixels[(600 * 1200 + left) * 4] === 255) left++;
  const shades = async (data: Uint8ClampedArray, margin: number) => {
    const area = { left: margin, top: margin, width: 1200 - 2 * margin, height: 1200 - 2 * margin };
    return sharp(data, { raw: { width: 1200, height: 1200, channels: 4 } })
      .extract(area).resize(100, 100).removeAlpha().greyscale().toColourspace("b-w").raw().toBuffer();
  };
  const a = await shades(pixels, left), b = await shades(picture, 0);
  const inside = [...a.keys()].filter((i) => Math.hypot((i % 100 - 50) / 30, (Math.floor(i / 100) - 45) / 33) < 1);
  const mean = (of: (i: number) => number) => inside.reduce((sum, i) => sum + of(i), 0) / inside.length;
  const ma = mean((i) => a[i]!), mb = mean((i) => b[i]!);
  return mean((i) => (a[i]! - ma) * (b[i]! - mb))
    / Math.sqrt(mean((i) => (a[i]! - ma) ** 2) * mean((i) => (b[i]! - mb) ** 2));
}

describe("ready-made themes with the default settings", () => {
  for (const name of ART_THEMES) test(`${name} is recognisable and scans`, async () => {
    const source = await theme(name);
    const result = renderArtQr({ url: "https://qr-stu.com/", source, blend: 65, style: "3d" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(await likeness(result.pixels, stylePixels(source, "3d"))).toBeGreaterThan(.55);
  });
});

test("moving the blend towards the picture never makes the subject less clear", async () => {
  for (const name of ["monkey", "tiger"]) {
    const source = await theme(name), clarity: number[] = [];
    for (const blend of [0, 65, 100]) {
      const result = renderArtQr({ url: "https://qr-stu.com/", source, blend, style: "realistic" });
      if (result.ok) clarity.push(await likeness(result.pixels, source));
    }
    expect(clarity).toHaveLength(3);
    expect(clarity[1]! - clarity[0]!).toBeGreaterThan(.1);
    expect(clarity[2]! - clarity[1]!).toBeGreaterThan(-.01);
  }
}, 15000);

test("the exported artwork encodes the whole URL and has a white quiet zone", () => {
  const source = new Uint8ClampedArray(1200 * 1200 * 4).fill(255);
  const result = renderArtQr({ url, source, blend: 65, style: "realistic" });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(jsQR(result.pixels, 1200, 1200)?.data).toBe(url);
  expect(result.pixels.subarray(0, 1200 * 4 * 60).every((v) => v === 255)).toBe(true);
});

test("the same theme produces six distinct, decodable styles without changing its source", async () => {
  const source = await theme("monkey");
  const copy = source.slice();
  const output = new Set<string>();
  for (const style of ART_STYLES) {
    const result = renderArtQr({ source, url: "https://qr-stu.com/", blend: 65, style });
    expect(result.ok).toBe(true);
    if (result.ok) output.add(Bun.hash(result.pixels).toString());
  }
  expect(output.size).toBe(6);
  expect(Buffer.compare(new Uint8Array(copy.buffer), new Uint8Array(source.buffer))).toBe(0);
}, 15000);

test("blocks placeholders and oversized payloads, and handles dark uploads", () => {
  const source = new Uint8ClampedArray(1200 * 1200 * 4);
  const render = (url: string) => renderArtQr({ url, source, style: "realistic", blend: 100 });
  expect(render("")).toEqual({ ok: false, error: "invalid" });
  expect(render("javascript:void(0)")).toEqual({ ok: false, error: "invalid" });
  expect(render("https://qr-stu.com/" + "a".repeat(600))).toEqual({ ok: false, error: "long" });
  expect(render("https://example.org/").ok).toBe(true);
});

test("every accepted length ends in a readable code", () => {
  const source = new Uint8ClampedArray(1200 * 1200 * 4).fill(90);
  for (const length of [80, 170, 260, 380, 430, 460, 500]) {
    const target = "https://example.org/".padEnd(length, "b");
    expect([length, renderArtQr({ url: target, source, blend: 65, style: "realistic" }).ok]).toEqual([length, true]);
  }
}, 15000);

test("a picture that hides the locating patterns falls back to plainer modules", () => {
  let seed = 7;
  const source = new Uint8ClampedArray(1200 * 1200 * 4).fill(255);
  for (let i = 0; i < source.length; i += 4)
    source.fill((seed = (seed * 48271) % 2147483647) / 2147483647 * 255, i, i + 3);
  for (const target of ["https://qr-stu.com/", "https://example.com/hanoi/menu?table=11&lang=vi"])
    expect(renderArtQr({ url: target, source, blend: 100, style: "realistic" }).ok).toBe(true);
}, 15000);

test("dense segmented payloads stay readable on a small screen", async () => {
  const target = "https://example.com/" + "123456789aAb!%20".repeat(10);
  const source = new Uint8ClampedArray(1200 * 1200 * 4).fill(180);
  const result = renderArtQr({ url: target, source, blend: 65, style: "realistic" });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  const bytes = await sharp(result.pixels, { raw: { width: 1200, height: 1200, channels: 4 } }).resize(256).raw().toBuffer();
  expect(jsQR(new Uint8ClampedArray(bytes), 256, 256)?.data).toBe(target);
});
