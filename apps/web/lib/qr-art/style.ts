import { ART_SIZE as side, type ArtStyle } from "./shared";

const stride = side * 4;
const tone = (pixels: Uint8ClampedArray, i: number) =>
  (pixels[i]! * 77 + pixels[i + 1]! * 150 + pixels[i + 2]! * 29) >> 8;

// A small directional brush. Follow the local contour and reject pixels
// across a sharp intensity boundary, so paint strokes do not bleed into eyes.
function paint(pixels: Uint8ClampedArray, out: Uint8ClampedArray, i: number, value: number, dx: number, dy: number) {
  const step = Math.abs(dx) > Math.abs(dy) * 2 ? stride
    : Math.abs(dy) > Math.abs(dx) * 2 ? 4 : dx * dy > 0 ? stride - 4 : stride + 4;
  let red = 0, green = 0, blue = 0, count = 0;
  for (let j = i - 6 * step; j <= i + 6 * step; j += step * 2) {
    if (Math.abs(tone(pixels, j) - value) > 48) continue;
    red += pixels[j]!; green += pixels[j + 1]!; blue += pixels[j + 2]!; count++;
  }
  const stroke = (value - tone(pixels, i - step * 3)) * .23;
  out[i] = Math.round(red / count / 23) * 24 + stroke + 6;
  out[i + 1] = Math.round(green / count / 23) * 23 + stroke;
  out[i + 2] = Math.round(blue / count / 23) * 22 + stroke + 7;
}

export function stylePixels(input: Uint8ClampedArray, style: ArtStyle | null) {
  if (!style || style === "realistic") return input;
  const pixels = input.slice();
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const i = (y * side + x) * 4;
      const j = (Math.min(side - 8, Math.max(7, y)) * side + Math.min(side - 8, Math.max(7, x))) * 4;
      const value = tone(input, i);
      const dx = tone(input, j + 8) - tone(input, j - 8);
      const dy = tone(input, j + 2 * stride) - tone(input, j - 2 * stride);
      const edge = Math.min(1, (Math.abs(dx) + Math.abs(dy)) / 120);
      if (style === "3d") {
        const light = Math.min(42, Math.max(-44, (dx + dy) * .38))
          + 20 - 44 * ((x / side - .42) ** 2 + (y / side - .35) ** 2);
        for (let c = i; c < i + 3; c++) pixels[c] = (input[c]! - 125) * 1.13 + 116 + light;
      } else if (style === "anime") {
        const ink = Math.min(.92, Math.max(0, edge - .32) * 1.6);
        for (let c = i; c < i + 3; c++) {
          const flat = Math.round((input[c]! * 1.18 - value * .18) / 48) * 48;
          pixels[c] = (flat + 14) * (1 - ink) + ink * (c === i + 2 ? 41 : 20);
        }
      } else if (style === "cyberpunk") {
        const neon = Math.max(0, value - 100) * 1.65;
        const pink = Math.min(1, Math.max(0, (input[i]! - input[i + 2]! + 90) / 170));
        pixels[i] = 14 + (value + edge * 125) * pink + neon * .24;
        pixels[i + 1] = 5 + (value + edge * 130) * (1 - pink) + neon * .33;
        pixels[i + 2] = 39 + value * .91 + edge * 154;
      } else if (style === "oil") {
        if (i === j) paint(input, pixels, i, value, dx, dy);
      } else {
        // Four flat tones; use broad samples to suppress fine texture.
        const avg = (value + tone(input, j - 20) + tone(input, j + 20)
          + tone(input, j - 5 * stride) + tone(input, j + 5 * stride)) / 5;
        const color = avg < 64 ? 0x182139 : avg < 130 ? 0x366b80 : avg < 185 ? 0xeda965 : 0xfff6dc;
        pixels[i] = color >> 16; pixels[i + 1] = (color >> 8) & 255; pixels[i + 2] = color & 255;
      }
    }
  }
  return pixels;
}
