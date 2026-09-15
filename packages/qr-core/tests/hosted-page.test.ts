import { describe, expect, test } from "bun:test";
import { renderHostedQrPage } from "../src/hosted-page.ts";

const content = {
  title: "<script>alert('xss')</script>",
  description: "Kênh chính thức",
  avatarFileId: "avatar-1",
  links: [{ label: "Trang chủ", url: "https://example.com" }],
  socials: [],
};

describe("renderHostedQrPage preview", () => {
  test("dịch lang và nhãn hệ thống theo locale mà không đổi nội dung QR", () => {
    const html = renderHostedQrPage({
      qrId: "localized-links",
      contentType: "bio",
      locale: "en",
      content: {
        title: "Tên workspace của khách",
        socials: [{ platform: "Instagram", url: "https://instagram.com/example" }],
      },
    });
    expect(html).toContain('<html lang="en">');
    expect(html).toContain("Social media");
    expect(html).toContain("Tên workspace của khách");
  });

  test("renders the links layout with a default avatar and directional cards", () => {
    const html = renderHostedQrPage({
      qrId: "links-1",
      contentType: "links",
      content: {
        title: "Title Heading Here",
        description: "Lorem ipsum",
        links: [
          { label: "Link 01", url: "https://example.com/1" },
          { label: "Link 02", url: "https://example.com/2" },
        ],
        socials: [],
      },
      previewMode: true,
    });

    expect(html).toContain('class="page page-links"');
    expect(html).toContain('class="links-hero"');
    expect(html).toContain('class="link-avatar link-avatar-placeholder"');
    expect(html.match(/class="link-card-arrow"/g)).toHaveLength(2);
    expect(html).toContain("background:#15C654");
  });

  test("đổi màu nền header theo content", () => {
    const html = renderHostedQrPage({
      qrId: "links-color",
      contentType: "links",
      content: {
        title: "Liên kết",
        headerColor: "#123456",
        links: [{ label: "Trang chủ", url: "https://example.com" }],
      },
    });

    expect(html).toContain('<header class="links-hero" style="background:#123456">');
  });

  test("render PDF theo Figma với thumbnail, theme và loading khi mở file", () => {
    const html = renderHostedQrPage({
      qrId: "pdf-figma",
      contentType: "pdf",
      content: {
        fileId: "pdf-1",
        thumbnailFileId: "thumb-1",
        title: "Catalogue",
        shortDescription: "Bảng sản phẩm kèm giá",
        description: "Lorem ipsum is placeholder text commonly used in the graphic",
        backgroundColor: "#ED714F",
        buttonColor: "#123456",
      },
      resolveAssetUrl: (fileId) => `/asset/${fileId}`,
    });

    expect(html).toContain('class="page page-pdf"');
    expect(html).toContain('class="pdf-preview"');
    expect(html).toContain('src="/asset/thumb-1"');
    expect(html).toContain('href="/asset/pdf-1"');
    expect(html).toContain('src="/icon/show.svg"');
    expect(html).toContain("--pdf-background:#ED714F");
    expect(html).toContain("--pdf-button:#123456");
    expect(html).toContain('role="status"');
    expect(html).toContain('src="/pdf-open.js"');
  });

  test("PDF preview vẫn khóa link và không nạp loading script", () => {
    const html = renderHostedQrPage({
      qrId: "pdf-preview",
      contentType: "pdf",
      content: {
        fileId: "pdf-1",
        title: "Catalogue",
        backgroundColor: "#ED714F",
        buttonColor: "#ED714F",
      },
      previewMode: true,
      resolveAssetUrl: (fileId) => `/asset/${fileId}`,
    });

    expect(html).toContain('src="/pdf-default.png"');
    expect(html).not.toContain('src="/pdf-open.js"');
    expect(html).toContain("a{pointer-events:none}");
  });

  test("renders BIO with cover, avatar and links", () => {
    const html = renderHostedQrPage({
      qrId: "bio-1",
      contentType: "bio",
      content: {
        title: "Linh",
        description: "Creator",
        avatarFileId: "avatar-1",
        coverFileId: "cover-1",
        links: [{ label: "Portfolio", url: "https://example.com" }],
        socials: [],
      },
      resolveAssetUrl: (fileId) => `/asset/${fileId}`,
    });
    expect(html).toContain("/asset/avatar-1");
    expect(html).toContain("/asset/cover-1");
    expect(html).toContain("Portfolio");
  });

  test("renders BIO theo layout Figma với màu, social icon và thông tin liên hệ", () => {
    const html = renderHostedQrPage({
      qrId: "bio-figma",
      contentType: "bio",
      content: {
        title: "Xuân Anh",
        profession: "Nhà sáng tạo nội dung.",
        description: "Mô tả hồ sơ",
        phone: "+84 96 8888 1996",
        email: "contact@qrstudio.com",
        address: "L7-22 Đại Kim, Hoàng Mai, Hà Nội",
        website: "https://qrstudio.com",
        contactButtonColor: "#123456",
        contactIconColor: "#abcdef",
        contactFields: [{ label: "Mã số thuế", value: "0123456789" }],
        links: [{ label: "Link 01", url: "https://example.com/link-01" }],
        socials: [
          { platform: "Facebook", url: "https://facebook.com/example" },
          { platform: "Instagram", url: "https://instagram.com/example" },
          { platform: "TikTok", url: "https://tiktok.com/@example" },
          { platform: "Youtube", url: "https://youtube.com/@example" },
        ],
      },
    });

    expect(html).toContain('class="page page-bio"');
    expect(html).toContain("--bio-button:#123456");
    expect(html).toContain("--bio-icon:#abcdef");
    expect(html).toContain('class="bio-contact-actions"');
    expect(html).toContain("--bio-icon-asset:url('/icon/Call.svg')");
    expect(html).toContain("--bio-icon-asset:url('/icon/Message.svg')");
    expect(html).toContain("--bio-icon-asset:url('/icon/Location.svg')");
    expect(html).toContain("--bio-icon-asset:url('/icon/globe-02.svg')");
    expect(html).toContain('src="/icon/circle-arrow-right-02.svg"');
    expect(html).toContain('src="/social/facebook.svg"');
    expect(html).toContain('src="/social/instagram.svg"');
    expect(html).toContain('src="/social/tiktok.svg"');
    expect(html).toContain('src="/social/youtube.svg"');
    expect(html).toContain("Mã số thuế");
    expect(html).toContain("Thông tin liên hệ");
    expect(html).toContain("Liên kết khác");
  });

  test("BIO dùng avatar và cover mặc định khi chưa upload", () => {
    const html = renderHostedQrPage({
      qrId: "bio-defaults",
      contentType: "bio",
      content: { title: "Xuân Anh", links: [], socials: [] },
    });

    expect(html).toContain('src="/cover-default.png"');
    expect(html).toContain('src="/avatar-default.png"');
  });

  test("hiển thị icon hãng trên nút App Store và Google Play", () => {
    const html = renderHostedQrPage({
      qrId: "app-1",
      contentType: "app",
      content: {
        appName: "Sống Xanh",
        stores: [
          { platform: "apple", url: "https://apps.apple.com" },
          { platform: "google", url: "https://play.google.com" },
        ],
      },
    });

    expect(html).toContain('class="store-icon store-icon-apple"');
    expect(html).toContain('class="store-icon store-icon-google"');
  });

  test("dùng asset resolver riêng và khóa điều hướng trong preview", () => {
    const html = renderHostedQrPage({
      qrId: "preview",
      contentType: "links",
      content,
      previewMode: true,
      resolveAssetUrl: (fileId) => `/api/files/${fileId}`,
    });

    expect(html).toContain("/api/files/avatar-1");
    expect(html).not.toContain("/api/public/qr/preview/files/avatar-1");
    expect(html).toContain('data-preview="true"');
    expect(html).toContain("a{pointer-events:none}");
    expect(html).toContain('font-family:"Inter"');
    expect(html).toContain('body[data-preview="true"] .page,body[data-preview="true"] .page *{font-size:15px!important;font-weight:500!important}');
    expect(html).toContain('body[data-preview="true"] .page h1{font-size:24px!important}');
    expect(html).toContain("&lt;script&gt;alert(&#39;xss&#39;)&lt;/script&gt;");
    expect(html).not.toContain("<script>alert('xss')</script>");
  });

  test("giữ nguyên URL asset và tương tác của trang public", () => {
    const html = renderHostedQrPage({
      qrId: "qr-1",
      contentType: "links",
      content,
    });

    expect(html).toContain("/api/public/qr/qr-1/files/avatar-1");
    expect(html).not.toContain('data-preview="true"');
    expect(html).not.toContain("a{pointer-events:none}");
    expect(html).toContain('font-family:"Avenir Next"');
    expect(html).toContain("h1{margin:0;font-size:clamp(30px,8vw,52px)");
    expect(html).toContain("font-weight:700");
  });
});
