import { describe, expect, test } from "bun:test";
import { createRequire } from "node:module";
import { BARCODE_FORMATS, createBarcodeSvg, type BarcodeDesign } from "./barcode";
import { exportWidths, rasterScale, sizedSvg } from "./barcode-export";
import { validateBarcode } from "./barcode-data";
import { decodeMatches, rateScan, symbolContrast } from "./barcode-scan";

// Next.js ships sharp for image optimisation; here it draws the exported SVG.
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp");
const base: BarcodeDesign = { format: "code-128", value: "ABC-123456", foreground: "#000000", background: "#ffffff", margin: 12, showText: true };

async function scan(design: BarcodeDesign) {
  const { data, info } = await sharp(Buffer.from(sizedSvg(createBarcodeSvg(design), 1))).flatten({ background: design.background }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return decodeMatches(new Uint8ClampedArray(data), info.width, info.height, design);
}

describe("barcode scan check", () => {
  for (const { id, label, example } of BARCODE_FORMATS)
    test(`reads back a generated ${label}`, async () => {
      expect(await scan({ ...base, format: id, value: example })).toBe(true);
    });

  test("reads long values, add-ons and structured GS1 data", async () => {
    expect(await scan({ ...base, value: "A1b2".repeat(20) })).toBe(true);
    expect(await scan({ ...base, format: "data-matrix", value: "a1".repeat(250) })).toBe(true);
    expect(await scan({ ...base, format: "ean-13", value: "4006381333931", addon: "52250" })).toBe(true);
    expect(await scan({ ...base, format: "isbn", value: "978-0-306-40615-7", addon: "52250" })).toBe(true);
    expect(await scan({ ...base, format: "isbn", value: "0306406152" })).toBe(true);
    expect(await scan({ ...base, format: "gs1-128", value: "(01)15400141288763(10)LOT-42(17)271231" })).toBe(true);
  });

  test("reads UPC-E for both number systems and every check digit", async () => {
    const values = Array.from({ length: 20 }, (_, index) => {
      const body = `${index % 2}${String(271828 + index * 40503).slice(0, 6)}`;
      const checked = validateBarcode({ format: "upc-e", value: body });
      return checked.ok ? body : checked.issue.suggestion!;
    });
    expect(new Set(values.map((value) => value[7])).size).toBeGreaterThan(6);
    for (const value of values) expect(await scan({ ...base, format: "upc-e", value }), value).toBe(true);
  });

  test("detects a picture that does not contain the entered value", async () => {
    const svg = createBarcodeSvg({ ...base, value: "OTHER" });
    const { data, info } = await sharp(Buffer.from(sizedSvg(svg, 1))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(await decodeMatches(new Uint8ClampedArray(data), info.width, info.height, base)).toBe(false);
    expect(await scan({ ...base, foreground: "#ffffff", background: "#000000" })).toBe(false);
  });
});

describe("scan rating", () => {
  test("rates contrast as a red-light scanner sees it", () => {
    expect(symbolContrast("#000000", "#ffffff")).toBeCloseTo(1);
    // Red bars look white to a red laser even though people can see them.
    expect(symbolContrast("#ff0000", "#ffffff")).toBeLessThan(0.05);
    expect(symbolContrast("#ffffff", "#000000")).toBeLessThan(0);
  });
  test("combines decoding, contrast and quiet zone", () => {
    expect(rateScan(base, true)).toEqual({ level: "high", reasons: [] });
    expect(rateScan({ ...base, margin: 8 }, true)).toEqual({ level: "medium", reasons: ["quiet_zone"] });
    expect(rateScan({ ...base, margin: 0 }, true)).toEqual({ level: "low", reasons: ["quiet_zone"] });
    expect(rateScan({ ...base, foreground: "#ff0000" }, true)).toEqual({ level: "low", reasons: ["contrast"] });
    expect(rateScan(base, false)).toEqual({ level: "unreadable", reasons: ["decode"] });
    expect(rateScan({ ...base, foreground: "#ffffff", background: "#000000" }, false)).toEqual({ level: "unreadable", reasons: ["contrast"] });
  });
});

describe("raster size", () => {
  test("scales modules by whole numbers within the pixel budget", () => {
    expect(rasterScale(286, 143, 1200)).toBe(5);
    expect(rasterScale(2745, 143, 600)).toBe(1);
    const scale = rasterScale(540, 540, 2400);
    expect(Number.isInteger(scale)).toBe(true);
    expect(540 * scale * 540 * scale).toBeLessThanOrEqual(4_000_000);
  });
  test("offers the real output widths and merges equal ones", () => {
    expect(exportWidths('<svg viewBox="0 0 568 220">')).toEqual([{ size: 600, width: 1136 }, { size: 1200, width: 1704 }, { size: 2400, width: 2840 }]);
    expect(exportWidths('<svg viewBox="0 0 2745 143">')).toEqual([{ size: 600, width: 2745 }]);
  });
  test("adds explicit dimensions to the SVG", () => {
    expect(sizedSvg('<svg viewBox="0 0 10 20" xmlns="x">', 3)).toBe('<svg width="30" height="60" viewBox="0 0 10 20" xmlns="x">');
    expect(() => sizedSvg("<svg>", 1)).toThrow();
  });
});
