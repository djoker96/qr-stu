import { describe, expect, test } from "bun:test";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { artFormat, steerMatrix, type Format, type Grid } from "./matrix";

// Deterministic noise: any picture must be safe, not only the ones we ship.
function noise(seed: number) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

function decode({ size, dark }: Grid) {
  const px = 6, side = (size + 8) * px;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const row = Math.floor(y / px) - 4, col = Math.floor(x / px) - 4;
      if (row >= 0 && col >= 0 && row < size && col < size && dark[row * size + col])
        pixels.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
    }
  }
  return jsQR(pixels, side, side, { inversionAttempts: "dontInvert" })?.data;
}

// The last column is how much of the centre must match. Ordinary padding gives
// one half, and so do the blocks that the URL itself fills.
const cases: Array<[string, Format, number]> = [
  ["https://qr-stu.com/", { version: 3, level: "M" }, .97],
  ["https://example.org/đào?src=ứng-dụng&x=01#section", { version: 6, level: "M" }, .65],
  ["HTTPS://EXAMPLE.ORG/12345678901234567890", { version: 5, level: "Q" }, .8],
  ["https://example.com/" + "123456789aAb!%20".repeat(10), { version: 12, level: "M" }, .75],
];

describe("a matrix steered by a picture", () => {
  for (const [url, format, match] of cases) {
    const size = format.version * 4 + 17, next = noise(format.version);
    const name = `${url.length}-character URL at version ${format.version}-${format.level}`;
    const wanted = Uint8Array.from({ length: size * size }, () => Number(next() < .5));
    // The centre matters most, as a face does.
    const weight = Float32Array.from(wanted, (_, i) =>
      1 / (1 + Math.hypot(Math.floor(i / size) - size / 2, i % size - size / 2)));
    const grid = () => steerMatrix(url, format, 3, wanted, weight);

    test(`still encodes the exact ${name}`, () => {
      expect(decode(grid())).toBe(url);
    });

    test(`follows the picture at the centre of a ${name}`, () => {
      const { dark, fixed } = grid();
      const ranked = [...weight.keys()].filter((i) => !fixed[i]).sort((a, b) => weight[b]! - weight[a]!);
      const centre = ranked.slice(0, Math.floor(ranked.length * .15));
      expect(centre.filter((i) => dark[i] === wanted[i]).length / centre.length).toBeGreaterThan(match);
    });
  }

  test("leaves the whole error-correction budget for real damage", () => {
    const size = 29, next = noise(3);
    const wanted = Uint8Array.from({ length: size * size }, () => Number(next() < .5));
    const grid = steerMatrix("https://qr-stu.com/", { version: 3, level: "M" }, 0, wanted, Float32Array.from(wanted, next));
    // Level M corrects 13 codewords here. Spoil exactly that many along the
    // right edge: one more, hidden inside the steered symbol, would be too many.
    for (let row = 9; row < size; row++)
      for (let col = 23; col < size; col++)
        if (col > 24 || row > 24 || (row > 11 && row < 20)) grid.dark[row * size + col]! ^= 1;
    expect(decode(grid)).toBe("https://qr-stu.com/");
    for (let row = 9; row < 13; row++) for (const col of [21, 22]) grid.dark[row * size + col]! ^= 1;
    expect(decode(grid)).toBeUndefined();
  });

  test("an ordinary URL survives losing a tenth of the symbol", () => {
    for (const url of ["https://qr-stu.com/", "https://example.com/hanoi/menu?table=11&lang=vi"]) {
      const format = artFormat(url), size = format.version * 4 + 17, next = noise(5);
      const wanted = Uint8Array.from({ length: size * size }, () => Number(next() < .5));
      const grid = steerMatrix(url, format, 0, wanted, Float32Array.from(wanted, next));
      const patch = Math.floor(size * Math.sqrt(.1)), from = (size - patch) >> 1;
      for (let row = from; row < from + patch; row++)
        for (let col = from; col < from + patch; col++) grid.dark[row * size + col]! ^= 1;
      expect(decode(grid)).toBe(url);
    }
  });
});

describe("the symbol chosen for a URL", () => {
  test("trades error correction for larger modules as the URL grows", () => {
    expect(artFormat("https://qr-stu.com/")).toEqual({ version: 4, level: "Q" });
    expect(artFormat("https://example.com/hanoi/menu?table=11&lang=vi")).toEqual({ version: 5, level: "Q" });
    expect(artFormat("https://a.vn/".padEnd(90, "x"))).toEqual({ version: 6, level: "M" });
  });

  test("never needs much smaller modules than level M", () => {
    for (let length = 14; length <= 500; length += 9) {
      const url = "https://a.vn/".padEnd(length, "x");
      const smallest = QRCode.create(url, { errorCorrectionLevel: "M" }).version;
      expect(artFormat(url).version).toBeLessThanOrEqual(Math.max(4, smallest + 2));
    }
  });
});
