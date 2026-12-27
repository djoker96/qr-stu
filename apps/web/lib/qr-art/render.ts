import { artFormat, steerMatrix, type Format, type Grid } from "./matrix";
import { ART_SIZE, artUrlError, type ArtInput, type ArtResult } from "./shared";
import { stylePixels } from "./style";
import { shrink, verifyArtQr } from "./verify";

const MASKS = [0, 1, 2, 3, 4, 5, 6, 7] as const;
// A picture darker than this under a module asks for a dark module.
const MIDTONE = 120;

type Picture = { side: number; margin: number; rgb: Float32Array; light: Float32Array };
type Art = {
  grid: Grid;
  picture: Picture;
  mean: Float32Array; // brightness of the picture under each module
  focus: Float32Array; // 1 on the subject, 0 on the background
  solid: Uint8Array; // finder and alignment modules, drawn without texture
  effort: Float32Array; // 0 shows as much picture as possible, 1 a plain module
  ceiling: Float32Array; // how far the module's centre may be from black or white
};

function smooth(from: number, to: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

// Scale the picture into the symbol area; the quiet zone around it stays white.
function place(pixels: Uint8ClampedArray, size: number): Picture {
  const margin = Math.ceil(4 * ART_SIZE / (size + 8)), side = ART_SIZE - 2 * margin;
  const rgb = new Float32Array(side * side * 3), light = new Float32Array(side * side);
  const source = (v: number) => Math.min(ART_SIZE - 1.001, Math.max(0, (v + .5) * ART_SIZE / side - .5));
  for (let y = 0, i = 0; y < side; y++) {
    const top = Math.floor(source(y)), wy = source(y) - top;
    for (let x = 0; x < side; x++, i++) {
      const sx = source(x), left = Math.floor(sx), wx = sx - left;
      const a = (top * ART_SIZE + left) * 4, b = a + ART_SIZE * 4;
      for (let c = 0; c < 3; c++)
        rgb[i * 3 + c] = (pixels[a + c]! * (1 - wx) + pixels[a + c + 4]! * wx) * (1 - wy)
          + (pixels[b + c]! * (1 - wx) + pixels[b + c + 4]! * wx) * wy;
      light[i] = .299 * rgb[i * 3]! + .587 * rgb[i * 3 + 1]! + .114 * rgb[i * 3 + 2]!;
    }
  }
  return { side, margin, rgb, light };
}

function moduleTones({ light, side }: Picture, size: number) {
  const mean = new Float32Array(size * size), texture = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    const top = Math.round(row * side / size), bottom = Math.round((row + 1) * side / size);
    for (let col = 0; col < size; col++) {
      const left = Math.round(col * side / size), right = Math.round((col + 1) * side / size);
      let sum = 0, squares = 0;
      for (let y = top; y < bottom; y++) for (let i = y * side + left; i < y * side + right; i++) {
        sum += light[i]!;
        squares += light[i]! ** 2;
      }
      const count = (bottom - top) * (right - left), average = sum / count;
      mean[row * size + col] = average;
      texture[row * size + col] = Math.sqrt(Math.max(0, squares / count - average ** 2));
    }
  }
  return { mean, texture };
}

// Subjects sit slightly above the middle. Above the default blend the area
// that favours the picture grows until it covers the whole symbol.
function subjectMap(size: number, blend: number) {
  const grow = 1 + Math.max(0, blend - 65) / 35 * .8;
  return Float32Array.from({ length: size * size }, (_, i) => {
    const x = (i % size + .5) / size - .5, y = (Math.floor(i / size) + .5) / size - .45;
    return Math.min(1, blend / 65) * (1 - smooth(.72, 1.2, Math.hypot(x / .36, y / .4) / grow));
  });
}

// Readers locate the symbol by these patterns. Timing and format modules are
// sampled like data, so they may carry the picture too.
function solidModules({ size, fixed }: Grid) {
  return fixed.map((value, i) => {
    const row = Math.floor(i / size), col = i % size, far = size - 8;
    if ((row < 8 && (col < 8 || col >= far)) || (row >= far && col < 8)) return 1;
    const version = size >= 45 && ((row < 6 && col >= size - 11) || (col < 6 && row >= size - 11));
    return Number(value && !version && row !== 6 && col !== 6 && row !== 8 && col !== 8);
  });
}

function prepare(url: string, format: Format, styled: Uint8ClampedArray, blend: number, effort: number): Art {
  const size = format.version * 4 + 17;
  const picture = place(styled, size), { mean, texture } = moduleTones(picture, size);
  // The few modules the picture controls always go to the subject; the blend
  // only decides how far its softer contrast reaches.
  const focus = subjectMap(size, blend), subject = subjectMap(size, 65);
  const wanted = Uint8Array.from(mean, (value) => Number(value < MIDTONE));
  const weight = mean.map((value, i) => (.06 + subject[i]!) * (Math.abs(value - MIDTONE) + 14 + texture[i]! / 2));
  const grid = MASKS.map((mask) => steerMatrix(url, format, mask, wanted, weight))
    .reduce((best, next) => next.cost < best.cost ? next : best);
  return {
    grid, picture, mean, focus, solid: solidModules(grid),
    effort: new Float32Array(size * size).fill(effort), ceiling: new Float32Array(size * size).fill(255),
  };
}

// Pull the picture towards black in dark modules and towards white in light
// ones, keeping its hue and texture, and only as far as a reader needs.
function compose({ grid: { size, dark }, picture, mean, focus, solid, effort, ceiling }: Art) {
  const { side, margin, rgb, light } = picture;
  const out = new Uint8ClampedArray(ART_SIZE * ART_SIZE * 4).fill(255);
  const amount = new Float32Array(size * size), limit = new Float32Array(size * size), core = new Float32Array(size * size);
  for (let i = 0; i < dark.length; i++) {
    const subject = focus[i]! * (1 - .75 * effort[i]!);
    const target = solid[i] ? 8 : (dark[i] ? 26 + 56 * subject : 19 + 58 * subject) * (1 - .62 * effort[i]!);
    amount[i] = 1 - Math.min(1, target / Math.max(1, dark[i] ? mean[i]! : 255 - mean[i]!));
    limit[i] = solid[i] ? target : target * (1.18 - .1 * effort[i]!);
    core[i] = solid[i] ? 2 : .97 - .33 * subject;
  }
  for (let row = 0; row < size; row++) {
    const top = Math.round(row * side / size), bottom = Math.round((row + 1) * side / size);
    for (let col = 0; col < size; col++) {
      const left = Math.round(col * side / size), right = Math.round((col + 1) * side / size);
      const m = row * size + col, paper = dark[m] ? 0 : 255;
      // Neighbours of the same colour blend into each other; a neighbour of the
      // other colour, or the edge of the symbol, leaves a rounded border.
      const neighbour = (dy: number, dx: number) => {
        const y = row + dy, x = col + dx, i = y * size + x;
        return x >= 0 && y >= 0 && x < size && y < size && dark[i] === dark[m] ? i : m;
      };
      const quadrants = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([dy, dx]) =>
        ({ h: neighbour(0, dx!), v: neighbour(dy!, 0), d: neighbour(dy!, dx!) }));
      for (let y = top; y < bottom; y++) {
        const dy = (y + .5 - top) / (bottom - top) - .5, v = Math.abs(dy);
        for (let x = left; x < right; x++) {
          const dx = (x + .5 - left) / (right - left) - .5, u = Math.abs(dx);
          const near = quadrants[(dy < 0 ? 0 : 2) + (dx < 0 ? 0 : 1)]!;
          const own = (1 - u) * (1 - v), side1 = u * (1 - v), side2 = (1 - u) * v, corner = u * v;
          const cap = limit[m]! * own + limit[near.h]! * side1 + limit[near.v]! * side2 + limit[near.d]! * corner;
          const pull = amount[m]! * own + amount[near.h]! * side1 + amount[near.v]! * side2 + amount[near.d]! * corner;
          const ex = near.h === m ? (2 * u) ** 2 : 0, ey = near.v === m ? (2 * v) ** 2 : 0;
          const inside = 1 - smooth(core[m]!, core[m]! + .2, Math.sqrt(Math.sqrt(ex * ex + ey * ey)));

          const i = y * side + x, level = Math.abs(light[i]! - paper);
          let next = level * (1 - pull * inside);
          if (solid[m]) next = cap * .5 + Math.min(next, cap) * .4;
          else if (next > cap) next -= (next - cap) * inside * .8; // flatten only the peaks
          if (next > ceiling[m]!) next -= (next - ceiling[m]!) * (1 - smooth(.15, 1, 2 * Math.sqrt(u * u + v * v)));

          const scale = next / Math.max(1, level), j = ((y + margin) * ART_SIZE + x + margin) * 4;
          for (let c = 0; c < 3; c++) out[j + c] = paper + (rgb[i * 3 + c]! - paper) * scale;
        }
      }
    }
  }
  return out;
}

// The local black point jsQR and ZXing derive from blocks of 8 x 8 pixels.
function blackPoints(gray: Uint8ClampedArray, side: number) {
  const width = side >> 3, points = new Float32Array(width * width);
  for (let row = 0; row < width; row++) for (let col = 0; col < width; col++) {
    let sum = 0, min = 255, max = 0;
    for (let y = row * 8; y < row * 8 + 8; y++) for (let x = col * 8; x < col * 8 + 8; x++) {
      const value = gray[(y * side + x) * 4]!;
      sum += value;
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
    const i = row * width + col;
    points[i] = sum / 64;
    if (max - min > 24) continue;
    points[i] = min / 2;
    if (!row || !col) continue;
    const near = (points[i - width]! + 2 * points[i - 1]! + points[i - width - 1]!) / 4;
    if (min < near) points[i] = near;
  }
  return points.map((_, i) => {
    const row = Math.min(width - 3, Math.max(2, Math.floor(i / width))), col = Math.min(width - 3, Math.max(2, i % width));
    let sum = 0;
    for (let y = row - 2; y <= row + 2; y++) for (let x = col - 2; x <= col + 2; x++) sum += points[y * width + x]!;
    return sum / 25;
  });
}

// Image sizes to judge, the margin each module needs there, and how far from
// its centre a reader may sample it.
const SIZES = [[1200, 7, .1], [512, 11, .1], [256, 14, 0], [160, 14, 0]] as const;
const SAMPLES = [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]] as const;

// Judge every module as a reader would and give only the weak ones more
// contrast. Reports whether there were any.
function strengthen({ grid: { size, dark }, picture: { side, margin }, effort, ceiling }: Art, pixels: Uint8ClampedArray) {
  let weak = false;
  for (const [width, need, spread] of SIZES) {
    const gray = shrink(pixels, width), black = blackPoints(gray, width);
    const at = (cell: number, offset: number) =>
      Math.floor((margin + (cell + .5 + offset * spread) * side / size) * width / ART_SIZE);
    for (let i = 0; i < dark.length; i++) {
      let gap = 255, reach = 255;
      for (const [dy, dx] of spread ? SAMPLES : SAMPLES.slice(0, 1)) {
        const y = at(Math.floor(i / size), dy), x = at(i % size, dx);
        const value = gray[(y * width + x) * 4]!, point = black[(y >> 3) * (width >> 3) + (x >> 3)]!;
        gap = Math.min(gap, dark[i] ? point - value : value - point);
        reach = Math.min(reach, dark[i] ? point : 255 - point);
      }
      if (gap >= need) continue;
      weak = true;
      ceiling[i] = Math.min(ceiling[i]! * .97, Math.max(4, reach - need - 5));
      // Small images average a whole module, so its centre alone is not enough.
      if (width < 500) effort[i] = Math.min(1, effort[i]! + .12 + (need - gap) / 90);
      else if (gap < need * .4) effort[i] = Math.min(1, effort[i]! + .12);
    }
  }
  return weak;
}

// What to change when a frame cannot be read back. First the grid, because at
// some module sizes a reader miscounts the modules of a small image. Then the
// texture, because it can be mistaken for the patterns that locate a symbol.
const ATTEMPTS = [
  { larger: 0, effort: 0 }, { larger: 1, effort: 0 },
  { larger: 0, effort: .6 }, { larger: 1, effort: .9 },
];

export function renderArtQr({ url, source, blend, style }: ArtInput): ArtResult {
  const error = artUrlError(url);
  if (error) return { ok: false, error };
  if (source.length !== ART_SIZE * ART_SIZE * 4 || !Number.isFinite(blend) || blend < 0 || blend > 100)
    return { ok: false, error: "invalid" };
  const styled = stylePixels(source, style), { version, level } = artFormat(url);
  for (const { larger, effort } of ATTEMPTS) {
    const art = prepare(url, { version: version + larger, level }, styled, blend, effort);
    let pixels = compose(art);
    for (let i = 0; i < 4 && strengthen(art, pixels); i++) pixels = compose(art);
    if (verifyArtQr(pixels, url)) return { ok: true, pixels };
  }
  return { ok: false, error: "contrast" };
}
