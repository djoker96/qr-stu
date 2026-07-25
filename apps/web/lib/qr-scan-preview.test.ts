import { describe, expect, test } from "bun:test";
import { buildQrScanPreviewDocument } from "./qr-scan-preview.ts";

describe("buildQrScanPreviewDocument", () => {
  test("render trang hosted bằng asset URL của phiên hiện tại", () => {
    const html = buildQrScanPreviewDocument({
      type: "links",
      content: {
        title: "Kênh An Nhiên",
        avatarFileId: "avatar-1",
        links: [{ label: "Cửa hàng", url: "https://example.com" }],
        socials: [],
      },
      assetUrls: { "avatar-1": "/api/files/avatar-1" },
      design: { foreground: "#0f766e", background: "#ffffff" },
    });

    expect(html).toContain("Kênh An Nhiên");
    expect(html).toContain("/api/files/avatar-1");
    expect(html).toContain('data-preview="true"');
  });

  test("mô phỏng Website tự chuyển đến URL đã nhập, không hiện nút trung gian", () => {
    const html = buildQrScanPreviewDocument({
      type: "url",
      content: { url: "https://xqr.vn/khuyen-mai" },
      assetUrls: {},
      design: { foreground: "#1d4ed8", background: "#ffffff" },
    });

    expect(html).toContain('data-redirect="direct"');
    expect(html).toContain("Đang mở trang web…");
    expect(html).toContain("https://xqr.vn/khuyen-mai");
    expect(html).not.toContain("Mở trang web");
    expect(html).not.toContain("javascript:");
    // Stack hệ thống phải đứng đầu: doc mô phỏng trình duyệt trên máy, và
    // "Inter" không hề được nạp bằng @font-face nên chỉ là khai báo suông.
    expect(html).toContain("font-family:-apple-system,BlinkMacSystemFont");
    expect(html).not.toContain('font-family:"Inter"');
    expect(html).toContain("font-size:24px");
    expect(html).toContain("font-size:15px");
    expect(html).toContain("font-weight:500");
    // e2e (`frame.locator(".url")`) bám vào class này — đừng đổi tên.
    expect(html).toContain('<p class="url">https://xqr.vn/khuyen-mai</p>');
    // Nội dung neo ở phần trên khung, không canh giữa 100vh.
    expect(html).toContain("padding:72px 24px 32px");
  });

  test("URL hợp lệ mới có thanh tải; thanh tải phải tắt khi giảm chuyển động", () => {
    const loading = buildQrScanPreviewDocument({
      type: "url",
      content: { url: "https://xqr.vn/khuyen-mai" },
      assetUrls: {},
    });
    expect(loading).toContain('<div class="bar"');
    expect(loading).toContain("@media (prefers-reduced-motion:reduce)");

    const invalid = buildQrScanPreviewDocument({
      type: "url",
      content: { url: "khong-phai-url" },
      assetUrls: {},
    });
    // Không có gì đang tải thì không được vờ hiện thanh tải.
    expect(invalid).not.toContain('<div class="bar"');
    expect(invalid).not.toContain('class="url"');
  });

  test("không đưa giao thức nguy hiểm vào Website preview", () => {
    const html = buildQrScanPreviewDocument({
      type: "url",
      content: { url: "javascript:alert(1)" },
      assetUrls: {},
    });

    expect(html).toContain("Nhập URL hợp lệ để mô phỏng.");
    expect(html).not.toContain("javascript:alert(1)");
  });

  test("mô phỏng Wi-Fi nhưng không đưa mật khẩu rõ vào HTML", () => {
    const html = buildQrScanPreviewDocument({
      type: "wifi",
      content: {
        ssid: "AnNhien Guest",
        auth: "WPA",
        password: "super-secret",
        hidden: true,
      },
      assetUrls: {},
      design: { foreground: "#0f766e", background: "#ffffff" },
    });

    expect(html).toContain("AnNhien Guest");
    expect(html).toContain("WPA");
    expect(html).toContain("Mạng ẩn");
    expect(html).toContain("Mật khẩu được bảo vệ");
    expect(html).not.toContain("super-secret");
    expect(html).toContain("h1{max-width:420px;margin:0 auto;font-size:24px");
    expect(html).toContain("body{margin:0;min-height:100vh");
    expect(html).toContain("font-weight:500");
    // Canh giữa 100vh đẩy thẻ mạng tràn khỏi đáy khung xem trước.
    expect(html).toContain("align-content:start");
    expect(html).not.toContain("place-content:center");
    expect(html).toContain('body[data-preview="true"] .outcome,body[data-preview="true"] .outcome *{font-size:15px!important;font-weight:500!important}');
    expect(html).toContain('body[data-preview="true"] .outcome h1{font-size:24px!important}');
  });
});
