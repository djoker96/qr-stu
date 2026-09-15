import { describe, expect, test } from "bun:test";
import {
  collectContentFileIds,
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
  test("PDF thumbnail được cấp quyền public cùng file chính", () => {
    expect(
      collectContentFileIds({
        fileId: "pdf-1",
        thumbnailFileId: "thumb-1",
      }),
    ).toEqual(["pdf-1", "thumb-1"]);
  });

  test("headerColor của links chỉ nhận mã hex 6 ký tự", () => {
    const base = {
      title: "Liên kết",
      links: [{ label: "Trang chủ", url: "https://example.com" }],
    };

    expect(() => validateHostedContent("links", { ...base, headerColor: "red" })).toThrow(ContentValidationError);
    expect(() => validateHostedContent("links", { ...base, headerColor: "#123456" })).not.toThrow();
  });

  test("links vẫn yêu cầu ít nhất một liên kết", () => {
    expect(() => validateHostedContent("links", { title: "Liên kết", links: [] })).toThrow(ContentValidationError);
  });

  test("từ chối ngày hết hạn coupon không tồn tại trên lịch", () => {
    expect(() =>
      validateHostedContent("coupon", {
        title: "Ưu đãi tháng 2",
        code: "FEB26",
        validUntil: "2026-02-31",
      }),
    ).toThrow(ContentValidationError);
  });

  test("BIO chấp nhận dữ liệu hồ sơ, màu sắc và trường liên hệ mở rộng", () => {
    expect(() =>
      validateHostedContent("bio", {
        title: "Xuân Anh",
        profession: "Nhà sáng tạo nội dung.",
        description: "Mô tả hồ sơ",
        phone: "+84 96 8888 1996",
        email: "contact@qrstudio.com",
        address: "Hà Nội",
        website: "https://qrstudio.com",
        contactButtonColor: "#15C654",
        contactIconColor: "#141B34",
        contactFields: [{ label: "Mã số thuế", value: "0123456789" }],
        links: [],
        socials: [{ platform: "Facebook", url: "https://facebook.com/example" }],
      }),
    ).not.toThrow();
  });

  test("BIO không bắt buộc liên kết nhưng vẫn chặn trường mở rộng chưa đầy đủ", () => {
    expect(() =>
      validateHostedContent("bio", {
        title: "Xuân Anh",
        links: [],
        contactFields: [{ label: "", value: "0123456789" }],
      }),
    ).toThrow(ContentValidationError);
  });

  test("BIO chặn email, website và màu không hợp lệ", () => {
    expect(() =>
      validateHostedContent("bio", {
        title: "Xuân Anh",
        email: "not-an-email",
        website: "ftp://qrstudio.com",
        contactButtonColor: "lime",
        links: [],
      }),
    ).toThrow(ContentValidationError);
  });

  test("PDF mới yêu cầu tiêu đề và màu theme, payload cũ vẫn tương thích", () => {
    expect(() =>
      validateHostedContent("pdf", {
        fileId: "pdf-1",
        company: "Acme",
        description: "Tài liệu cũ",
      }),
    ).not.toThrow();

    expect(() =>
      validateHostedContent("pdf", {
        fileId: "pdf-1",
        backgroundColor: "#ED714F",
        buttonColor: "#ED714F",
      }),
    ).toThrow("thiếu field 'title'");

    expect(() =>
      validateHostedContent("pdf", {
        fileId: "pdf-1",
        title: "Catalogue",
        shortDescription: "Bảng sản phẩm kèm giá",
        description: "Mô tả dài",
        backgroundColor: "#ED714F",
        buttonColor: "#123456",
        thumbnailFileId: "thumb-1",
      }),
    ).not.toThrow();
  });
});
