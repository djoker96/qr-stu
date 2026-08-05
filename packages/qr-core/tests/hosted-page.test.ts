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
