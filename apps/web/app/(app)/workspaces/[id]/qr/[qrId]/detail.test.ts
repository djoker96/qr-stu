import { describe, expect, mock, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

mock.module("next/navigation", () => ({
  useRouter: () => ({ push() {}, refresh() {} }),
  usePathname: () => "/workspaces/ws-1/qr/qr-1",
}));

const { DownloadRow, saveQrDestination } = await import("./detail.tsx");

describe("DownloadRow", () => {
  test("hiển thị đủ định dạng, kích thước và chọn 1024×1024 mặc định", () => {
    const html = renderToStaticMarkup(
      createElement(DownloadRow, {
        data: "https://example.com",
        design: {},
        name: "QR test",
        tier: "pro" as const,
      }),
    );

    expect(html).toContain("Tải QR xuống");
    for (const label of ["PNG", "JPEG", "SVG", "PDF", "EPS", "IN ẤN"])
      expect(html).toContain(`>${label}<`);
    for (const size of [512, 1024, 2048, 4096])
      expect(html).toContain(`>${size}×${size}<`);
    expect(html).toContain('aria-pressed="true">1024×1024</button>');
    expect(html.indexOf("Kích thước")).toBeLessThan(html.indexOf(">PNG<"));
    expect(html).not.toContain("PRO");
  });

  test("gói Free vẫn hiện đủ option, cái ngoài gói bị khoá kèm nhãn PRO", () => {
    const html = renderToStaticMarkup(
      createElement(DownloadRow, {
        data: "https://example.com",
        design: {},
        name: "QR test",
        tier: "free" as const,
        workspaceId: "ws-1",
      }),
    );

    // Không ẩn option nào — user phải thấy được mình đang thiếu gì.
    for (const label of ["PNG", "JPEG", "SVG", "PDF", "EPS", "IN ẤN"])
      expect(html).toContain(`${label}<`);
    for (const size of [512, 1024, 2048, 4096])
      expect(html).toContain(`${size}×${size}`);

    // Free: exportMaxSize 512, exportFormats png/jpeg → 3 size + 4 định dạng bị khoá.
    expect(html.match(/>PRO</g)).toHaveLength(7);
    expect(html).toContain('aria-pressed="true">512×512');
    expect(html).toContain("/workspaces/ws-1/billing");
  });
});

describe("saveQrDestination", () => {
  test("gửi đúng URL đích và phương thức cập nhật", async () => {
    let request: { input: string; init?: RequestInit } | undefined;
    const fetcher = async (input: string | URL | Request, init?: RequestInit) => {
      request = { input: String(input), init };
      return new Response(null, { status: 200 });
    };

    await saveQrDestination("ws-1", "qr-1", "https://example.com/new", fetcher);

    expect(request?.input).toBe("/api/workspaces/ws-1/qr/qr-1/destination");
    expect(request?.init?.method).toBe("PUT");
    expect(JSON.parse(String(request?.init?.body))).toEqual({ url: "https://example.com/new" });
  });

  test("báo lỗi khi API từ chối cập nhật", async () => {
    const fetcher = async () => new Response(null, { status: 500 });

    expect(saveQrDestination("ws-1", "qr-1", "https://example.com/new", fetcher)).rejects.toThrow(
      "destination_update_failed",
    );
  });
});
