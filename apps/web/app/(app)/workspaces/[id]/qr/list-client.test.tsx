import { describe, expect, mock, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { PublicQr } from "@qr/qr-core";

mock.module("next/navigation", () => ({
  useRouter: () => ({ push() {}, refresh() {} }),
  usePathname: () => "/workspaces/ws-1/qr",
}));

const { QrGridCard } = await import("./list-client.tsx");

const qr = {
  id: "qr-1",
  workspaceId: "ws-1",
  type: "dynamic",
  status: "active",
  name: "QR demo",
  description: null,
  contentType: null,
  content: {},
  slug: "qr-demo",
  tags: [],
  design: {},
  expiresAt: null,
  scanLimit: null,
  fallbackUrl: null,
  campaignId: null,
  folderId: null,
  archivedAt: null,
  createdAt: new Date("2026-07-16T00:00:00Z"),
  updatedAt: new Date("2026-07-16T00:00:00Z"),
  hasPassword: false,
  scanCount: 4,
} satisfies PublicQr;

describe("QrGridCard permissions", () => {
  test("ẩn menu lưu trữ/xoá khi người dùng chỉ có quyền đọc", () => {
    const html = renderToStaticMarkup(createElement(QrGridCard, {
      qr,
      workspaceId: "ws-1",
      redirectBaseUrl: "http://localhost:8787",
      canWrite: false,
      onAction() {},
    }));

    expect(html).not.toContain("Mở menu QR demo");
    expect(html).toContain("localhost:8787/qr-demo");
  });

  test("hiện menu thao tác khi người dùng có quyền ghi", () => {
    const html = renderToStaticMarkup(createElement(QrGridCard, {
      qr,
      workspaceId: "ws-1",
      redirectBaseUrl: "http://localhost:8787",
      canWrite: true,
      onAction() {},
    }));

    expect(html).toContain("Mở menu QR demo");
  });
});
