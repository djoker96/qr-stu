import { describe, expect, test } from "bun:test";
import {
  MAX_SVG_LOGO_BYTES,
  checkSvgUpload,
  looksLikeSvg,
  rejectUnsafeSvg,
} from "./svg-upload.ts";

const CLEAN_SVG = '<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>';
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe("looksLikeSvg", () => {
  test("nhận diện <svg>, khai báo xml và doctype", () => {
    expect(looksLikeSvg(CLEAN_SVG)).toBe(true);
    expect(looksLikeSvg('<?xml version="1.0"?><svg/>')).toBe(true);
    expect(looksLikeSvg('<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN">')).toBe(true);
  });

  test("bỏ qua khoảng trắng đầu file", () => {
    expect(looksLikeSvg('\n\t  <svg viewBox="0 0 1 1"/>')).toBe(true);
  });

  test("không nhận ảnh raster hay HTML", () => {
    expect(looksLikeSvg(PNG_MAGIC.toString("utf8"))).toBe(false);
    expect(looksLikeSvg("<html><body>x</body></html>")).toBe(false);
    expect(looksLikeSvg("%PDF-1.4")).toBe(false);
  });
});

describe("rejectUnsafeSvg", () => {
  test("SVG sạch đi qua", () => {
    expect(rejectUnsafeSvg(CLEAN_SVG)).toBeNull();
  });

  test.each([
    ['<svg><script>alert(1)</script></svg>', "thẻ <script>"],
    ['<svg><foreignObject><b/></foreignObject></svg>', "thẻ <foreignObject>"],
    ['<svg><iframe src="x"/></svg>', "thẻ nhúng"],
    ['<!DOCTYPE svg [<!ENTITY a "b">]><svg/>', "khai báo <!ENTITY>"],
    ['<svg onload="alert(1)"/>', "thuộc tính sự kiện on*"],
    ['<svg><a href="javascript:alert(1)">x</a></svg>', "URL script"],
    ['<svg><image href="https://evil.test/a.png"/></svg>', "tham chiếu ra ngoài"],
  ])("từ chối %p", (source, label) => {
    expect(rejectUnsafeSvg(source)).toBe(`SVG chứa ${label} không được phép`);
  });

  test("từ chối SVG vượt 512KB", () => {
    const huge = `<svg>${"x".repeat(MAX_SVG_LOGO_BYTES)}</svg>`;
    expect(rejectUnsafeSvg(huge)).toBe("SVG vượt quá 512KB");
  });
});

describe("checkSvgUpload", () => {
  test("chuẩn hoá mimeType khi nội dung thật là SVG", () => {
    // Client khai sai là image/png, sniff vẫn ra SVG.
    expect(checkSvgUpload(Buffer.from(CLEAN_SVG), "logo.png", "image/png")).toEqual({
      ok: true,
      mimeType:"image/svg+xml",
    });
  });

  test("ảnh raster đi qua nguyên vẹn", () => {
    expect(checkSvgUpload(PNG_MAGIC, "logo.png", "image/png")).toEqual({
      ok: true,
      mimeType:"image/png",
    });
  });

  test("khai là SVG nhưng nội dung không phải → từ chối", () => {
    expect(checkSvgUpload(Buffer.from("<html/>"), "logo.svg", "image/svg+xml")).toEqual({
      ok: false,
      error: "file không phải SVG hợp lệ",
    });
  });

  test("SVG có script bị từ chối dù client khai image/png", () => {
    expect(
      checkSvgUpload(
        Buffer.from("<svg><script>alert(1)</script></svg>"),
        "logo.png",
        "image/png",
      ),
    ).toEqual({ ok: false, error: "SVG chứa thẻ <script> không được phép" });
  });
});
