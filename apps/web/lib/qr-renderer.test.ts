import { describe, expect, test } from "bun:test";
import {
  createQrDownloadFileName,
  dotPatternPath,
  getQrFrameBounds,
  namespaceSvgIds,
  normalizeQrSvgSize,
  qrPaperColor,
  sizeSvgLogo,
} from "./qr-renderer.ts";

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
