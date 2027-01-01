import QRCode from "qrcode";
import { getBlocksCount, getTotalCodewordsCount } from "qrcode/lib/core/error-correction-code.js";

// Readers stop at the end-of-message marker, so the padding after it is free.
// Reed-Solomon parity is linear: flipping one padding bit always flips the same
// set of modules. Elimination over GF(2) therefore finds the padding that makes
// the symbol follow a picture, while it still encodes the exact URL and keeps
// its whole error-correction budget for real damage.

export type Format = { version: number; level: "M" | "Q" };

export type Grid = {
  size: number;
  dark: Uint8Array; // 1 = dark, row by row
  fixed: Uint8Array; // 1 = finder, timing, alignment, format or version module
  cost: number; // total weight of the modules that still differ from the picture
};

// Arithmetic of the QR Reed-Solomon field, GF(256) over 0x11d.
const EXP = new Uint8Array(510), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x > 127 ? 0x11d : 0);
}
const multiply = (a: number, b: number) => a && b ? EXP[LOG[a]! + LOG[b]!]! : 0;

function generator(degree: number) {
  let poly = [1];
  for (let i = 0; i < degree; i++)
    poly = [...poly, 0].map((c, j) => c ^ (j ? multiply(poly[j - 1]!, EXP[i]!) : 0));
  return poly;
}

// Modules in the order codeword bits are placed: column pairs from the right,
// alternately upwards and downwards, around the vertical timing pattern.
function placement(size: number, fixed: Uint8Array) {
  const order: number[] = [];
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let i = 0; i < size; i++) {
      const row = up ? size - 1 - i : i;
      for (let col = right; col > right - 2; col--) if (!fixed[row * size + col]) order.push(row * size + col);
    }
  }
  return order;
}

// One vector per free data bit: the bit itself plus every parity bit it flips.
function freeVectors(first: number, data: number, ec: number) {
  const poly = generator(ec), vectors: Uint32Array[] = [];
  let parity = poly.slice(1);
  for (let codeword = data - 1; codeword >= first; codeword--) {
    for (let bit = 0; bit < 8; bit++) {
      const vector = new Uint32Array(Math.ceil((data + ec) / 4));
      const flip = (at: number, byte: number) => {
        for (let b = 0; b < 8; b++) if (byte >> b & 1) vector[at * 8 + 7 - b >> 5]! |= 1 << (at * 8 + 7 - b & 31);
      };
      flip(codeword, 1 << bit);
      parity.forEach((c, j) => flip(data + j, multiply(c, 1 << bit)));
      vectors.push(vector);
    }
    const lead = parity[0]!;
    parity = parity.map((_, j) => (parity[j + 1] ?? 0) ^ multiply(lead, poly[j + 1]!));
  }
  return vectors;
}

function encode(url: string, { version, level }: Format, maskPattern: QRCode.QRCodeMaskPattern) {
  const { modules, segments, errorCorrectionLevel } =
    QRCode.create(url, { version, maskPattern, errorCorrectionLevel: level });
  const { size } = modules;
  const dark = new Uint8Array(size * size), fixed = new Uint8Array(size * size);
  for (let i = 0; i < dark.length; i++) {
    const row = Math.floor(i / size), col = i % size;
    dark[i] = Number(Boolean(modules.get(row, col)));
    fixed[i] = Number(Boolean(modules.isReserved(row, col)));
  }
  const order = placement(size, fixed), codewords = order.length >> 3;
  const blocks = getBlocksCount(version, errorCorrectionLevel);
  const ec = getTotalCodewordsCount(version, errorCorrectionLevel) / blocks;
  const countBits = version < 10 ? 0 : version < 27 ? 1 : 2;
  const used = Math.ceil(segments.reduce((bits, segment) =>
    bits + 4 + segment.mode.ccBits[countBits]! + segment.getBitsLength(), 4) / 8);
  return { size, dark, fixed, order, codewords, blocks, ec, used, dataCodewords: codewords - ec * blocks };
}

// The smallest symbol whose padding lets the picture control 8% of the modules.
// Below version 4 a face is only a handful of modules wide.
function fit(url: string, level: Format["level"]): Format {
  let version = Math.max(4, QRCode.create(url, { errorCorrectionLevel: level }).version);
  for (;; version++) {
    const { order, dataCodewords, used } = encode(url, { version, level }, 0);
    if ((dataCodewords - used) * 8 >= order.length * .08) return { version, level };
  }
}

// Error correction survives glare, folds and scratches, but it needs more and
// therefore smaller modules, which phones lose first at a distance. Level Q
// still reads with a tenth of the symbol covered; beyond version 6 the size of
// the modules matters more.
export function artFormat(url: string): Format {
  const format = fit(url, "Q");
  return format.version > 6 ? fit(url, "M") : format;
}

export function steerMatrix(url: string, format: Format, maskPattern: QRCode.QRCodeMaskPattern,
  wanted: Uint8Array, weight: Float32Array): Grid {
  const { size, dark, fixed, order, codewords, blocks, ec, used, dataCodewords } = encode(url, format, maskPattern);
  const short = Math.floor(dataCodewords / blocks), longFrom = blocks - codewords % blocks;
  // The few modules after the last codeword carry nothing at all.
  for (const i of order.slice(codewords * 8)) dark[i] = wanted[i]!;

  let start = 0;
  for (let block = 0; block < blocks; block++) {
    const data = short + Number(block >= longFrom);
    const vectors = freeVectors(Math.min(data, Math.max(0, used - start)), data, ec);
    start += data;

    // Undo the interleaving: which module shows each bit of this block?
    const at = Array.from({ length: (data + ec) * 8 }, (_, bit) => {
      const codeword = bit >> 3;
      const position = codeword < short ? codeword * blocks + block
        : codeword < data ? short * blocks + block - longFrom
        : dataCodewords + (codeword - data) * blocks + block;
      return order[position * 8 + (bit & 7)]!;
    });
    const wrong = new Uint32Array(Math.ceil(at.length / 32));
    at.forEach((i, bit) => { if (dark[i] !== wanted[i]) wrong[bit >> 5]! |= 1 << (bit & 31); });

    // Settle the most important modules first; each one uses up one vector.
    const ranked = [...at.keys()].sort((a, b) => weight[at[b]!]! - weight[at[a]!]!);
    let settled = 0;
    for (const bit of ranked) {
      if (settled === vectors.length) break;
      const word = bit >> 5, flag = 1 << (bit & 31);
      const found = vectors.findIndex((vector, i) => i >= settled && vector[word]! & flag);
      if (found < 0) continue;
      const pivot = vectors[found]!;
      vectors[found] = vectors[settled]!;
      vectors[settled++] = pivot;
      const apply = (target: Uint32Array) => { for (let i = 0; i < target.length; i++) target[i]! ^= pivot[i]!; };
      for (let i = Math.max(found, settled); i < vectors.length; i++) if (vectors[i]![word]! & flag) apply(vectors[i]!);
      if (wrong[word]! & flag) apply(wrong);
    }
    at.forEach((i, bit) => { dark[i] = wanted[i]! ^ (wrong[bit >> 5]! >>> (bit & 31) & 1); });
  }

  let cost = 0;
  for (let i = 0; i < dark.length; i++) if (dark[i] !== wanted[i]) cost += weight[i]!;
  return { size, dark, fixed, cost };
}
