import { expect, test } from "bun:test";
import QRCode from "qrcode";
import { ART_SIZE } from "./shared";
import { verifyArtQr } from "./verify";

const url = "https://example.org/colour";

function draw(dark: number[], light: number[]) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  const step = ART_SIZE / (modules.size + 8);
  const pixels = new Uint8ClampedArray(ART_SIZE * ART_SIZE * 4).fill(255);
  for (let y = 0, i = 0; y < ART_SIZE; y++) {
    for (let x = 0; x < ART_SIZE; x++, i += 4) {
      const row = Math.floor(y / step) - 4, col = Math.floor(x / step) - 4;
      const inside = row >= 0 && col >= 0 && row < modules.size && col < modules.size;
      pixels.set(inside && modules.get(row, col) ? dark : light, i);
    }
  }
  return pixels;
}

test("a coloured code is judged by its brightness, not by one colour channel", () => {
  // Crimson on pale cyan: the red channel is identical in both, the brightness is not.
  expect(verifyArtQr(draw([225, 0, 40], [225, 245, 255]), url)).toBe(true);
});

test("two colours of the same brightness are rejected", () => {
  expect(verifyArtQr(draw([200, 60, 60], [60, 130, 70]), url)).toBe(false);
});
