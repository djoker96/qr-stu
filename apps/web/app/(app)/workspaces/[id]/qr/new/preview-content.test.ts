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

  test("landing image upload dùng fileId thay vì URL placeholder", () => {
    const state = createInitialWizardState();
    state.contents.landing.title = "Landing";
    state.contents.landing.blocks = [{
      id: "image-1",
      type: "image",
      image: { id: "file-landing", name: "hero.jpg", mimeType: "image/jpeg", sizeBytes: 100, url: "/api/files/file-landing" },
      src: "https://",
      alt: "Hero",
    }];
    expect(buildContentPayload("landing", state.contents)).toMatchObject({
      blocks: [{ type: "image", fileId: "file-landing", alt: "Hero" }],
    });
  });

  test("BIO ban đầu dùng ảnh thật làm avatar và cover mẫu", () => {
    const state = createInitialWizardState();
    const preview = buildPreviewContent("bio", state.contents);
    const avatarFileId = String(preview.content.avatarFileId);
    const coverFileId = String(preview.content.coverFileId);

    expect(preview.assetUrls[avatarFileId]).toStartWith("https://images.unsplash.com/");
    expect(preview.assetUrls[coverFileId]).toStartWith("https://images.unsplash.com/");
  });

  test("Landing ban đầu có nhiều widget mẫu và ảnh thật", () => {
    const state = createInitialWizardState();
    const preview = buildPreviewContent("landing", state.contents);
    const blocks = preview.content.blocks as Array<Record<string, unknown>>;
    const image = blocks.find((block) => block.type === "image");

    expect(blocks.length).toBeGreaterThan(5);
    expect(image).toBeDefined();
    expect(preview.assetUrls[String(image?.fileId)]).toStartWith("https://images.unsplash.com/");

    state.contents.landing.title = "Landing của tôi";
    const actual = buildPreviewContent("landing", state.contents);
    expect(actual.content.blocks).toEqual([
      {
        type: "hero",
        title: "Chào mừng bạn",
        subtitle: "Một trang giới thiệu ngắn gọn, đẹp và dễ chia sẻ.",
        background: "#2563eb",
        textColor: "#ffffff",
      },
    ]);
  });

  test("Thực đơn và Ứng dụng ban đầu dùng ảnh thật, không hiện Amazon Appstore", () => {
    const state = createInitialWizardState();
    const menu = buildPreviewContent("menu", state.contents);
    const app = buildPreviewContent("app", state.contents);
    const menuContent = menu.content as {
      logoFileId: string;
      sections: Array<{ items: Array<{ imageFileId: string }> }>;
    };

    expect(menu.assetUrls[menuContent.logoFileId]).toStartWith(
      "https://images.unsplash.com/",
    );
    for (const item of menuContent.sections[0]?.items ?? []) {
      expect(menu.assetUrls[item.imageFileId]).toStartWith(
        "https://images.unsplash.com/",
      );
    }
    expect(app.assetUrls[String(app.content.logoFileId)]).toStartWith(
      "https://images.unsplash.com/",
    );
    expect(app.content.stores).toEqual([
      { platform: "apple", url: "https://apps.apple.com" },
      { platform: "google", url: "https://play.google.com" },
    ]);
  });

  test("có dữ liệu mô phỏng cho đủ 12 loại QR", () => {
    const state = createInitialWizardState();
    const types = [
      "url",
      "pdf",
      "links",
      "bio",
      "landing",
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
