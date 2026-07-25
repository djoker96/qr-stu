import { describe, expect, mock, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { PublicQr } from "@qr/qr-core";

mock.module("next/navigation", () => ({
  useRouter: () => ({ push() {}, refresh() {} }),
  usePathname: () => "/workspaces/ws-1/qr",
}));

const { QrGridCard, default: QrListClient } = await import("./list-client.tsx");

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

const listProps = {
  workspaceId: "ws-1",
  redirectBaseUrl: "http://localhost:8787",
  items: [] as PublicQr[],
  total: 0,
  page: 1,
  pageSize: 20,
  canWrite: true,
  currentSearch: "",
  currentType: "",
  currentStatus: "",
  currentCampaignId: "",
  currentFolderId: "",
  currentTag: "",
  dateFrom: "",
  dateTo: "",
  campaigns: [],
  tags: [],
  folders: [],
  currentSort: "createdAt",
  currentOrder: "desc",
};

describe("QrListClient empty state", () => {
  test("hiện nút tạo mã đầu tiên khi chưa có QR nào", () => {
    const html = renderToStaticMarkup(createElement(QrListClient, listProps));

    expect(html).toContain("Chưa có mã QR nào. Tạo mã đầu tiên!");
    expect(html).toContain("Tạo mã QR đầu tiên");
    expect(html).toContain("/workspaces/ws-1/qr/new");
  });

  test("ẩn nút tạo khi chỉ có quyền đọc", () => {
    const html = renderToStaticMarkup(createElement(QrListClient, { ...listProps, canWrite: false }));

    expect(html).toContain("Chưa có mã QR nào. Tạo mã đầu tiên!");
    expect(html).not.toContain("Tạo mã QR đầu tiên");
  });

  test("không hiện nút tạo khi bộ lọc không ra kết quả", () => {
    const html = renderToStaticMarkup(createElement(QrListClient, { ...listProps, currentSearch: "abc" }));

    expect(html).toContain("Không có kết quả phù hợp.");
    expect(html).not.toContain("Tạo mã QR đầu tiên");
  });
});
