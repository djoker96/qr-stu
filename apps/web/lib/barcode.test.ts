import { describe, expect, test } from "bun:test";
import { BARCODE_FORMATS, createBarcodeSvg, type BarcodeDesign } from "./barcode";
import { rasterEps, rasterPdf } from "./barcode-document-export";

const base: BarcodeDesign = { format: "code-128", value: "ABC-123456", foreground: "#222222", background: "#ffffff", margin: 8, showText: true };

describe("homepage barcode generation", () => {
  for (const format of BARCODE_FORMATS) {
    test(`creates a valid ${format.label} SVG`, () => {
      const svg = createBarcodeSvg({ ...base, format: format.id, value: format.example });
      expect(svg).toStartWith("<svg");
      expect(svg).toContain("viewBox=");
      expect(svg).toContain("<path");
    });
  }
  test("keeps Data Matrix modules square", () => {
    for (const value of ["QR-1", "a".repeat(500)]) {
      const [, , width, height] = createBarcodeSvg({ ...base, format: "data-matrix", value }).match(/viewBox="([^"]+)"/)![1]!.split(" ").map(Number);
      expect(width).toBe(height);
    }
  });
  test("draws ISBN-10, unhyphenated ISBN-13 and add-ons", () => {
    const width = (design: Partial<BarcodeDesign>) => Number(createBarcodeSvg({ ...base, ...design }).match(/viewBox="0 0 (\d+)/)![1]);
    expect(width({ format: "isbn", value: "0306406152" })).toBeGreaterThan(0);
    expect(width({ format: "isbn", value: "9780306406157", addon: "52250" })).toBeGreaterThan(width({ format: "isbn", value: "9780306406157" }));
    expect(width({ format: "ean-13", value: "4006381333931", addon: "05" })).toBeGreaterThan(width({ format: "ean-13", value: "4006381333931" }));
  });
  test("refuses accented text instead of encoding different characters", () => {
    expect(() => createBarcodeSvg({ ...base, value: "Mã vạch" })).toThrow();
  });
  test("rejects wrong EAN check digits instead of keeping an old preview", () => {
    expect(() => createBarcodeSvg({ ...base, format: "ean-13", value: "4006381333932" })).toThrow();
  });
  test("validates appearance options and input size", () => {
    expect(() => createBarcodeSvg({ ...base, foreground: "url(bad)" })).toThrow();
    expect(() => createBarcodeSvg({ ...base, margin: -1 })).toThrow();
    expect(() => createBarcodeSvg({ ...base, value: "a".repeat(2001) })).toThrow();
  });
  test("writes a PDF with byte-accurate image and cross-reference streams", async () => {
    const blob = rasterPdf(2, 1, new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const document = new TextDecoder("latin1").decode(bytes);
    expect(blob.type).toBe("application/pdf");
    expect(document).toStartWith("%PDF-1.4");
    expect(document).toContain("/MediaBox [0 0 0.48 0.24]");
    expect(document).toContain("/ColorSpace /DeviceRGB /BitsPerComponent 8 /Length 6");
    const start = Number(document.match(/startxref\n(\d+)/)![1]);
    expect(new TextDecoder().decode(bytes.slice(start, start + 4))).toBe("xref");
    const references = document.slice(start).matchAll(/(\d{10}) 00000 n/g);
    let object = 1;
    for (const reference of references) {
      const offset = Number(reference[1]);
      expect(new TextDecoder().decode(bytes.slice(offset, offset + 7))).toBe(`${object++} 0 obj`);
    }
    expect(object).toBe(6);
    expect(document).toEndWith("%%EOF\n");
    expect(() => rasterPdf(2, 1, new Uint8ClampedArray(3))).toThrow();
  });
  test("writes RGB image data as a complete EPS document", () => {
    const result = rasterEps(2, 1, new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]));
    expect(result).toStartWith("%!PS-Adobe-3.0 EPSF-3.0");
    expect(result).toContain("ff00000000ff");
    expect(result).toEndWith("%%EOF\n");
    expect(() => rasterEps(2, 1, new Uint8ClampedArray(3))).toThrow();
  });
});
