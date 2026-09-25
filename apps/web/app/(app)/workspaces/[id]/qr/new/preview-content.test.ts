import { describe, expect, test } from "bun:test";
import {
  buildContentPayload,
  createInitialWizardState,
  DEFAULT_URL,
  hydrateMenuContents,
  validateWizardContent,
} from "./wizard-model.ts";
import { buildPreviewContent } from "./preview-content.ts";

describe("buildPreviewContent", () => {
  test("wizard mới dùng URL mặc định và giữ URL người dùng nhập", () => {
    const state = createInitialWizardState();

    const initial = buildPreviewContent("url", state.contents);
    expect(initial.hasSamples).toBe(false);
    expect(initial.content.url).toBe(DEFAULT_URL);
    expect(state.contents.links.links[0]?.url).toBe(DEFAULT_URL);
    expect(state.contents.bio.website).toBe(DEFAULT_URL);
    expect(state.contents.bio.links[0]?.url).toBe(DEFAULT_URL);
    expect(state.contents.vcard.websites[0]?.value).toBe(DEFAULT_URL);
    expect(state.contents.gallery.websiteUrl).toBe(DEFAULT_URL);
    expect(state.contents.menu.website).toBe(DEFAULT_URL);
    expect(state.contents.app.websiteUrl).toBe(DEFAULT_URL);
    expect(state.contents.coupon.ctaUrl).toBe(DEFAULT_URL);

    state.contents.url.url = "https://xqr.vn/khuyen-mai";
    const actual = buildPreviewContent("url", state.contents);
    expect(actual.hasSamples).toBe(false);
    expect(actual.content.url).toBe("https://xqr.vn/khuyen-mai");

    state.contents.url.url = "";
    const restored = buildPreviewContent("url", state.contents);
    expect(restored.hasSamples).toBe(true);
    expect(restored.content.url).toBe(DEFAULT_URL);
  });

  test("không trộn danh sách mẫu khi đã có liên kết thật", () => {
    const state = createInitialWizardState();

    const sample = buildPreviewContent("links", state.contents);
    expect(sample.content.headerColor).toBe("#15C654");
    expect(sample.content.title).toBe("Title Heading Here");
    expect(sample.content.links).toHaveLength(6);
    expect(sample.content.socials).toEqual([]);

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

    state.contents.links.headerColor = "#123456";
    expect(buildPreviewContent("links", state.contents).content.headerColor).toBe(
      "#123456",
    );
    expect(buildContentPayload("links", state.contents).headerColor).toBe(
      "#123456",
    );
  });

  test("PDF dùng mẫu Figma, fallback thumbnail và payload field mới", () => {
    const state = createInitialWizardState();
    const preview = buildPreviewContent("pdf", state.contents);

    expect(preview.content.title).toBe("Catalogue");
    expect(preview.content.shortDescription).toBe("Bảng sản phẩm kèm giá");
    expect(preview.content.description).toContain("Lorem ipsum");
    expect(preview.content.backgroundColor).toBe("#ED714F");
    expect(preview.content.buttonColor).toBe("#ED714F");
    expect(preview.assetUrls[String(preview.content.thumbnailFileId)]).toBe(
      "/pdf-default.png",
    );

    expect(buildContentPayload("pdf", state.contents)).toMatchObject({
      title: "",
      shortDescription: "",
      description: "",
      backgroundColor: "#ED714F",
      buttonColor: "#ED714F",
    });
    expect(buildContentPayload("pdf", state.contents)).not.toHaveProperty(
      "company",
    );
  });

  test("PDF dùng thumbnail thật và yêu cầu tiêu đề khi kiểm tra wizard", () => {
    const state = createInitialWizardState();
    state.contents.pdf.file = {
      id: "pdf-real",
      name: "catalog.pdf",
      mimeType: "application/pdf",
      sizeBytes: 128,
      url: "/api/files/pdf-real",
    };
    state.contents.pdf.thumbnail = {
      id: "thumb-real",
      name: "catalog-thumbnail.png",
      mimeType: "image/png",
      sizeBytes: 64,
      url: "/api/files/thumb-real",
    };

    const preview = buildPreviewContent("pdf", state.contents);
    expect(preview.content.thumbnailFileId).toBe("thumb-real");
    expect(preview.assetUrls["thumb-real"]).toBe("/api/files/thumb-real");
    expect(validateWizardContent("pdf", state.contents)).toContain(
      "Nhập tiêu đề tài liệu PDF.",
    );

    state.contents.pdf.title = "Catalogue";
    expect(validateWizardContent("pdf", state.contents)).toEqual([]);
    expect(buildContentPayload("pdf", state.contents)).toMatchObject({
      fileId: "pdf-real",
      thumbnailFileId: "thumb-real",
      title: "Catalogue",
    });
  });

  test("kiểm tra màu nền header của links", () => {
    const state = createInitialWizardState();
    state.contents.links.title = "Liên kết";
    state.contents.links.links = [
      { id: "link-real", label: "Trang chủ", url: "https://example.com" },
    ];

    expect(validateWizardContent("links", state.contents)).toEqual([]);
    state.contents.links.headerColor = "#123";
    expect(validateWizardContent("links", state.contents)).toContain(
      "Màu nền header phải là mã hex hợp lệ.",
    );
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

  test("BIO ban đầu dùng ảnh mặc định local làm avatar và cover mẫu", () => {
    const state = createInitialWizardState();
    const preview = buildPreviewContent("bio", state.contents);
    const avatarFileId = String(preview.content.avatarFileId);
    const coverFileId = String(preview.content.coverFileId);

    expect(preview.assetUrls[avatarFileId]).toBe("/avatar-default.png");
    expect(preview.assetUrls[coverFileId]).toBe("/cover-default.png");
    expect(preview.content.title).toBe("Xuân Anh");
    expect(preview.content.profession).toBe("Nhà sáng tạo nội dung.");
    expect(preview.content.socials).toHaveLength(4);
  });

  test("BIO chỉ đưa các dòng liên hệ, link và social đã nhập đủ vào payload", () => {
    const state = createInitialWizardState();
    state.contents.bio.title = "Hồ sơ của tôi";
    state.contents.bio.contactFields = [
      { id: "complete", label: "Mã số thuế", value: "0123456789" },
      { id: "incomplete", label: "", value: "bỏ qua" },
    ];
    state.contents.bio.links = [
      { id: "complete", label: "Website", url: "https://example.com" },
      { id: "incomplete", label: "", url: "https://example.com/ignored" },
    ];
    state.contents.bio.socials = [
      { id: "complete", platform: "Facebook", url: "https://facebook.com/me" },
      { id: "incomplete", platform: "Instagram", url: "" },
    ];

    expect(buildContentPayload("bio", state.contents)).toMatchObject({
      contactFields: [{ label: "Mã số thuế", value: "0123456789" }],
      links: [{ label: "Website", url: "https://example.com" }],
      socials: [{ platform: "Facebook", url: "https://facebook.com/me" }],
    });
  });

  test("BIO bỏ qua dòng link và social chưa hoàn chỉnh khi kiểm tra wizard", () => {
    const state = createInitialWizardState();
    state.contents.bio.title = "Hồ sơ của tôi";
    state.contents.bio.links = [{ id: "partial-link", label: "", url: "https://example.com" }];
    state.contents.bio.socials = [{ id: "partial-social", platform: "Facebook", url: "" }];

    expect(validateWizardContent("bio", state.contents)).toEqual([]);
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

  test("có dữ liệu mô phỏng cho đủ 11 loại QR mới", () => {
    const state = createInitialWizardState();
    const types = [
      "url",
      "pdf",
      "links",
      "bio",
      "landing",
      "gallery",
      "menu",
      "app",
      "coupon",
      "wifi",
      "social",
    ] as const;

    for (const type of types) {
      const preview = buildPreviewContent(type, state.contents);
      expect(preview.hasSamples).toBe(type !== "url");
      expect(Object.keys(preview.content).length).toBeGreaterThan(0);
    }
  });
});

describe("hydrateMenuContents", () => {
  test("round-trips stored menu content through the shared editor payload", () => {
    const stored = {
      logoFileId: "logo-id",
      restaurantName: "Bếp Demo",
      description: "Dữ liệu thử",
      sections: [{
        name: "Món chính",
        description: "Phục vụ trưa",
        items: [{ name: "Cơm rau", translatedName: "Vegetable rice", description: "", price: "75.000đ", imageFileId: "dish-id", allergens: ["đậu nành"] }],
      }],
      openingHours: [{ day: "monday", from: "09:00", to: "18:00", closed: false }],
      contacts: { phone: "0900000000", email: "demo@example.com", website: "https://example.com" },
      socials: [{ platform: "Instagram", url: "https://instagram.com/example" }],
    };

    const contents = hydrateMenuContents(stored);
    expect(validateWizardContent("menu", contents)).toEqual([]);
    expect(buildContentPayload("menu", contents)).toEqual(stored);
  });
});
