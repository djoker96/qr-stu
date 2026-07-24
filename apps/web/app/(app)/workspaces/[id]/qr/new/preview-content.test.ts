import { describe, expect, test } from "bun:test";
import {
  buildContentPayload,
  createInitialWizardState,
} from "./wizard-model.ts";
import { buildPreviewContent } from "./preview-content.ts";

describe("buildPreviewContent", () => {
  test("dùng mẫu cho field trống và thay bằng URL thật khi người dùng nhập", () => {
    const state = createInitialWizardState();

    const sample = buildPreviewContent("url", state.contents);
    expect(sample.hasSamples).toBe(true);
    expect(sample.content.url).toBe("https://example.com/uu-dai-mua-he");

    state.contents.url.url = "https://xqr.vn/khuyen-mai";
    const actual = buildPreviewContent("url", state.contents);
    expect(actual.hasSamples).toBe(false);
    expect(actual.content.url).toBe("https://xqr.vn/khuyen-mai");

    state.contents.url.url = "";
    const restored = buildPreviewContent("url", state.contents);
    expect(restored.hasSamples).toBe(true);
    expect(restored.content.url).toBe("https://example.com/uu-dai-mua-he");
  });

  test("không trộn danh sách mẫu khi đã có liên kết thật", () => {
    const state = createInitialWizardState();
    state.contents.links.title = "Kênh chính thức";

    const withSamples = buildPreviewContent("links", state.contents);
    expect(withSamples.content.title).toBe("Kênh chính thức");
    expect(withSamples.content.description).toBeTruthy();
    expect(withSamples.content.links).toBeArray();
    expect((withSamples.content.links as unknown[]).length).toBeGreaterThan(1);

    state.contents.links.links = [
      { id: "link-real", label: "Cửa hàng", url: "https://shop.xqr.vn" },
    ];
    const withActualList = buildPreviewContent("links", state.contents);
    expect(withActualList.content.links).toEqual([
      { label: "Cửa hàng", url: "https://shop.xqr.vn" },
    ]);
  });

  test("ảnh thật đầu tiên thay toàn bộ gallery mẫu và giữ URL riêng tư", () => {
    const state = createInitialWizardState();
    state.contents.gallery.images = [
      {
        id: "file-real",
        name: "anh-that.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 128,
        url: "/api/files/file-real",
      },
    ];

    const preview = buildPreviewContent("gallery", state.contents);
    expect(preview.content.imageFileIds).toEqual(["file-real"]);
    expect(preview.assetUrls["file-real"]).toBe("/api/files/file-real");
    expect(
      Object.keys(preview.assetUrls).some((id) =>
        id.startsWith("preview-sample:"),
      ),
    ).toBe(false);
  });

  test("dữ liệu mẫu không đi vào payload lưu", () => {
    const state = createInitialWizardState();
    const preview = buildPreviewContent("links", state.contents);
    const payload = buildContentPayload("links", state.contents);

    expect(preview.hasSamples).toBe(true);
    expect(payload.title).toBe("");
    expect(JSON.stringify(payload)).not.toContain("preview-sample:");
    expect(JSON.stringify(payload)).not.toContain("Thương hiệu Việt");
    expect(JSON.stringify(payload)).not.toContain("data:image/svg+xml");
  });

  test("có dữ liệu mô phỏng cho đủ 10 loại QR", () => {
    const state = createInitialWizardState();
    const types = [
      "url",
      "pdf",
      "links",
      "vcard",
      "gallery",
      "menu",
      "app",
      "coupon",
      "wifi",
      "social",
    ] as const;

    for (const type of types) {
      const preview = buildPreviewContent(type, state.contents);
      expect(preview.hasSamples).toBe(true);
      expect(Object.keys(preview.content).length).toBeGreaterThan(0);
    }
  });
});
