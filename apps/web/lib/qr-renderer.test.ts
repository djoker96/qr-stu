import { describe, expect, test } from "bun:test";
import {
  createQrDownloadFileName,
  createJpegPdf,
  createVectorQrEps,
  dotPatternPath,
  getQrFrameBounds,
  namespaceSvgIds,
  normalizeQrSvgSize,
  qrPaperColor,
  sizeSvgLogo,
} from "./qr-renderer.ts";

const JPEG_FIXTURE = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

describe("dotPatternPath", () => {
  test("tạo path vector riêng cho mọi pattern mở rộng", () => {
    const styles = [
      "diamond",
      "cross",
      "mosaic",
      "plus",
      "star",
      "heart",
      "sparkle",
      "small-square",
    ] as const;

    const paths = styles.map((style) => dotPatternPath(style, 10, 20, 8));
    expect(paths.every(Boolean)).toBe(true);
    expect(new Set(paths).size).toBe(styles.length);
  });
});

describe("QR print exports", () => {
  test("khung có nền foreground giữ lớp giấy tương phản khi nền QR trong suốt", () => {
    for (const frame of ["caption", "speech", "ribbon", "pin-footer", "phone", "beer-mug"] as const)
      expect(qrPaperColor("transparent", "#17202a", frame)).toBe("#ffffff");

    expect(qrPaperColor("transparent", "#17202a", "badge")).toBe("transparent");
    expect(qrPaperColor("#fefefe", "#17202a", "caption")).toBe("#fefefe");
  });

  test("tính đúng biên khung dọc, ngang và khung cũ", () => {
    expect(getQrFrameBounds("phone", 300)).toEqual({ width: 300, height: 450 });
    expect(getQrFrameBounds("detached-caption", 300)).toEqual({ width: 300, height: 384 });
    expect(getQrFrameBounds("beer-mug", 300)).toEqual({ width: 354, height: 435 });
    expect(getQrFrameBounds("caption", 300)).toEqual({ width: 300, height: 360 });
  });

  test("đặt tên file với tiền tố QR-STU và tên tiếng Việt không dấu", () => {
    expect(createQrDownloadFileName("Đặc sản Cà phê #1", "svg")).toBe(
      "QR-STU_Dac_san_Ca_phe_1.svg",
    );
  });

  test("giữ tên an toàn cho ký tự đặc biệt và dùng tên mặc định khi rỗng", () => {
    expect(createQrDownloadFileName("  Khuyến mãi / 50%  ", "png")).toBe(
      "QR-STU_Khuyen_mai_50.png",
    );
    expect(createQrDownloadFileName("   ", "svg")).toBe("QR-STU_ma_QR.svg");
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

  test("EPS nền trong suốt không tô nền toàn khổ", async () => {
    const opaque = await (
      await createVectorQrEps({
        data: "https://example.com",
        design: { foreground: "#17202a", background: "#ffffff" },
        size: 512,
      })
    ).text();
    const transparent = await (
      await createVectorQrEps({
        data: "https://example.com",
        design: { foreground: "#17202a", background: "transparent" },
        size: 512,
      })
    ).text();

    expect(opaque).toContain("\n0 0 512 512 rectfill\n");
    // Nếu không bỏ hẳn, postscriptColor() sẽ fallback về đen → nền EPS đen.
    expect(transparent).not.toContain("\n0 0 512 512 rectfill\n");
    expect(transparent).toContain("rectfill"); // các module vẫn được vẽ
  });
});

describe("sizeSvgLogo", () => {
  test("SVG chỉ có viewBox được ép width/height (nếu không <img> đo ra 0)", () => {
    const svg = sizeSvgLogo('<svg viewBox="0 0 48 24"><path d="M0 0h48v24H0z"/></svg>', 512);

    expect(svg).toContain('width="512"');
    expect(svg).toContain('height="512"');
    expect(svg).toContain('viewBox="0 -12 48 48"'); // pad thành vuông, giữ nội dung
    expect(svg).toContain('<path d="M0 0h48v24H0z"/>');
  });

  test("SVG có width/height nhưng không viewBox bị ghi đè đúng", () => {
    const svg = sizeSvgLogo('<svg width="80" height="20"><rect/></svg>', 512);

    expect(svg).toContain('width="512"');
    expect(svg).toContain('height="512"');
    expect(svg).not.toContain('width="80"');
    expect(svg).toContain("<rect/>");
  });

  test("chuỗi không phải SVG thì throw", () => {
    expect(() => sizeSvgLogo("<html/>", 512)).toThrow("qr_logo_invalid");
  });
});

describe("namespaceSvgIds", () => {
  test("đổi id cùng mọi tham chiếu url(#) và href=#", () => {
    const out = namespaceSvgIds(
      '<svg><linearGradient id="a"/><path fill="url(#a)"/><use xlink:href="#a"/></svg>',
      "p-",
    );

    expect(out).toContain('id="p-a"');
    expect(out).toContain('fill="url(#p-a)"');
    expect(out).toContain('xlink:href="#p-a"');
    expect(out).not.toMatch(/#a["')]/);
  });

  test("đổi class cùng selector trong <style> (convention .cls-N của Illustrator)", () => {
    const out = namespaceSvgIds(
      '<svg><style>.cls-1{fill:red}</style><path class="cls-1 cls-2"/></svg>',
      "p-",
    );

    expect(out).toContain(".p-cls-1{fill:red}");
    expect(out).toContain('class="p-cls-1 p-cls-2"');
  });

  test("id chứa metachar regex không làm vỡ pattern", () => {
    const out = namespaceSvgIds(
      '<svg><clipPath id="a.b(c)"/><g clip-path="url(#a.b(c))"/></svg>',
      "p-",
    );

    expect(out).toContain('id="p-a.b(c)"');
    expect(out).toContain('clip-path="url(#p-a.b(c))"');
  });

  test("id không được tham chiếu vẫn đổi (tránh đè id của mã QR)", () => {
    expect(namespaceSvgIds('<svg><g id="Layer_1"/></svg>', "p-")).toContain(
      'id="p-Layer_1"',
    );
  });
});
