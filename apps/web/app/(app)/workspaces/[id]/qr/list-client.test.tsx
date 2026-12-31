import { describe, expect, mock, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { PublicQr } from "@qr/qr-core";
import { dashboardText } from "@/lib/dashboard-copy";

mock.module("next/navigation", () => ({
  useRouter: () => ({ push() {}, refresh() {} }),
  usePathname: () => "/workspaces/ws-1/qr",
}));

const { BulkBar, QrGridCard, needsAssignmentConfirmation, default: QrListClient } = await import("./list-client.tsx");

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
  startsAt: null,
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

describe("QR assignment confirmation", () => {
  test("cảnh báo khi ít nhất một QR đang ở thư mục khác", () => {
    expect(needsAssignmentConfirmation([
      { ...qr, folderId: "folder-old" },
      { ...qr, id: "qr-2", folderId: null },
    ], "folder", "folder-new")).toBe(true);
  });

  test("không cảnh báo với QR chưa gán hoặc đã ở đúng chiến dịch", () => {
    expect(needsAssignmentConfirmation([
      qr,
      { ...qr, id: "qr-2", campaignId: "campaign-1" },
    ], "campaign", "campaign-1")).toBe(false);
  });
});

describe("BulkBar assignment actions", () => {
  test("hiện thao tác thư mục và chiến dịch khi có QR được chọn", () => {
    const html = renderToStaticMarkup(createElement(BulkBar, {
      selectedQrs: [qr],
      workspaceId: "ws-1",
      folders: [{ id: "folder-1", name: "Folder 1" }],
      campaigns: [{ id: "campaign-1", name: "Campaign 1" }],
      onClear() {},
      onBulkDelete() {},
      onBulkPause() {},
      onBulkArchive() {},
      onBulkTag() {},
      onAssign() {},
    }));

    expect(html).toContain("Thêm vào thư mục");
    expect(html).toContain("Thêm vào chiến dịch");
  });
});

describe("assignment translations", () => {
  test("dịch thao tác mới cho mọi locale ngoài tiếng Việt", () => {
    for (const locale of ["en", "fr", "es", "de", "ja", "ko", "ru"]) {
      expect(dashboardText(locale, "Thêm vào thư mục")).not.toBe("Thêm vào thư mục");
      expect(dashboardText(locale, "Thêm vào chiến dịch")).not.toBe("Thêm vào chiến dịch");
      expect(dashboardText(locale, "Một số mã QR đang ở thư mục khác. Bạn có muốn chuyển chúng sang thư mục mới?")).not.toMatch(/^Một số mã QR/);
    }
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
