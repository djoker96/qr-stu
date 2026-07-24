import { describe, expect, test } from "bun:test";
import {
  createQrDownloadFileName,
  createJpegPdf,
  createVectorQrEps,
  normalizeQrSvgSize,
} from "./qr-renderer.ts";

const JPEG_FIXTURE = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

describe("QR print exports", () => {
  test("đặt tên file với tiền tố xQRcode và tên tiếng Việt không dấu", () => {
    expect(createQrDownloadFileName("Đặc sản Cà phê #1", "svg")).toBe(
      "xQRcode_Dac_san_Ca_phe_1.svg",
    );
  });

  test("chuẩn hóa SVG có khung thành file vuông mà không cắt nội dung", () => {
    const svg = normalizeQrSvgSize(
      '<svg width="1024" height="1228.8" viewBox="0 0 1024 1228.8"><text>CTA</text></svg>',
      1024,
    );

    expect(svg).toContain('width="1024"');
    expect(svg).toContain('height="1024"');
    expect(svg).toContain('viewBox="-102.4 0 1228.8 1228.8"');
    expect(svg).toContain("<text>CTA</text>");
  });

  test("tạo PDF vuông đúng kích thước từ ảnh JPEG", async () => {
    const pdf = createJpegPdf(JPEG_FIXTURE, 1024);
    const bytes = new Uint8Array(await pdf.arrayBuffer());
    const text = new TextDecoder("latin1").decode(bytes);

    expect(pdf.type).toBe("application/pdf");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/MediaBox [0 0 1024 1024]");
    expect(text).toContain("/Width 1024 /Height 1024");
    expect(text).toContain("%%EOF");
  });

  test("tạo EPS vector chỉnh sửa được thay vì nhúng ảnh raster", async () => {
    const eps = await createVectorQrEps({
      data: "https://example.com",
      design: { foreground: "#17202a", background: "#ffffff" },
      size: 2048,
    });
    const text = await eps.text();

    expect(eps.type).toBe("application/postscript");
    expect(text.startsWith("%!PS-Adobe-3.0 EPSF-3.0")).toBe(true);
    expect(text).toContain("%%BoundingBox: 0 0 2048 2048");
    expect(text).toContain("rectfill");
    expect(text).not.toContain("DCTDecode");
    expect(text).not.toContain("/ImageType");
  });
});
