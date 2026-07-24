import { describe, expect, test } from "bun:test";
import {
  encodeContent,
  validateHostedContent,
  UnsupportedContentTypeError,
  ContentValidationError,
} from "../src/content.ts";

describe("encodeContent (7 loại MVP)", () => {
  test("url hợp lệ", () => {
    expect(encodeContent("url", { url: "https://x.vn/a" })).toBe("https://x.vn/a");
  });
  test("url sai → ContentValidationError", () => {
    expect(() => encodeContent("url", { url: "notaurl" })).toThrow(ContentValidationError);
    expect(() => encodeContent("url", { url: "ftp://x.vn" })).toThrow(ContentValidationError);
  });
  test("text", () => {
    expect(encodeContent("text", { text: "xin chào" })).toBe("xin chào");
  });
  test("phone → tel:", () => {
    expect(encodeContent("phone", { phone: "+84901234567" })).toBe("tel:+84901234567");
  });
  test("sms → SMSTO", () => {
    expect(encodeContent("sms", { phone: "+84901", message: "hi" })).toBe("SMSTO:+84901:hi");
  });
  test("email → mailto với subject/body", () => {
    const r = encodeContent("email", { email: "a@x.vn", subject: "hi", body: "yo" });
    expect(r.startsWith("mailto:a@x.vn?")).toBe(true);
    expect(r).toContain("subject=hi");
  });
  test("email sai → error", () => {
    expect(() => encodeContent("email", { email: "bad" })).toThrow(ContentValidationError);
  });
  test("wifi WPA", () => {
    const r = encodeContent("wifi", { ssid: "Net", auth: "WPA", password: "p@ss" });
    expect(r).toBe("WIFI:T:WPA;S:Net;P:p@ss;H:false;;");
  });
  test("wifi nopass không cần password", () => {
    const r = encodeContent("wifi", { ssid: "Open", auth: "nopass" });
    expect(r).toBe("WIFI:T:nopass;S:Open;P:;H:false;;");
  });
  test("wifi escape ký tự đặc biệt trong ssid", () => {
    const r = encodeContent("wifi", { ssid: "a;b", auth: "WEP", password: "x" });
    expect(r).toContain("S:a\\;b;");
  });
  test("vcard", () => {
    const r = encodeContent("vcard", { name: "Đạt", phone: "+84901", email: "d@x.vn", org: "HBLAB" });
    expect(r).toContain("BEGIN:VCARD");
    expect(r).toContain("FN:Đạt");
    expect(r).toContain("TEL:+84901");
    expect(r).toContain("END:VCARD");
  });
  test("thiếu field bắt buộc → error", () => {
    expect(() => encodeContent("wifi", { auth: "WPA", password: "x" })).toThrow(ContentValidationError);
  });
  test("loại ngoài MVP → UnsupportedContentTypeError", () => {
    expect(() => encodeContent("vcard_plus", {})).toThrow(UnsupportedContentTypeError);
  });

  test("file type → requires fileId field", () => {
    expect(() => encodeContent("file", {})).toThrow(ContentValidationError);
    expect(encodeContent("file", { fileId: "abc-123" })).toBe("/api/files/abc-123");
    expect(encodeContent("file", { fileId: "abc-123", fileName: "doc.pdf" })).toBe(
      "/api/files/abc-123?name=doc.pdf",
    );
  });
});

describe("validateHostedContent", () => {
  test("từ chối ngày hết hạn coupon không tồn tại trên lịch", () => {
    expect(() =>
      validateHostedContent("coupon", {
        title: "Ưu đãi tháng 2",
        code: "FEB26",
        validUntil: "2026-02-31",
      }),
    ).toThrow(ContentValidationError);
  });
});
