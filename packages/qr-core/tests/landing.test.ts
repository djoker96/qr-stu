/**
 * TDD: Landing page rendering
 */
import { describe, expect, test } from "bun:test";
import { renderLandingPage } from "../src/landing.ts";
import type { LandingPage } from "../src/landing.ts";
import { ContentValidationError, validateHostedContent } from "../src/content.ts";

describe("renderLandingPage", () => {
  test("renders a localized public landing shell", () => {
    const html = renderLandingPage({ title: "Customer page", blocks: [{ type: "social", links: [] }], theme: { fontFamily: "Arial", bgColor: "#fff", textColor: "#000" } }, { locale: "ja" });
    expect(html).toContain('<html lang="ja">');
    expect(html).toContain("ソーシャルメディア");
  });

  test("renders empty page with title", () => {
    const page: LandingPage = { title: "Test", blocks: [], theme: { fontFamily: "Arial", bgColor: "#fff", textColor: "#000" } };
    const html = renderLandingPage(page);
    expect(html).toContain("<title>Test</title>");
    expect(html).toContain("</html>");
  });

  test("renders hero block", () => {
    const page: LandingPage = {
      title: "Landing",
      blocks: [{ type: "hero", title: "Welcome", subtitle: "Hello", background: "#2563eb", textColor: "#fff" }],
      theme: { fontFamily: "Inter", bgColor: "#fff", textColor: "#000" },
    };
    const html = renderLandingPage(page);
    expect(html).toContain("Welcome");
    expect(html).toContain("Hello");
    expect(html).toContain("background:#2563eb");
  });

  test("renders button block with solid style", () => {
    const page: LandingPage = {
      title: "Page",
      blocks: [{ type: "button", text: "Click", url: "https://example.com", style: "solid", color: "#000" }],
      theme: { fontFamily: "Arial", bgColor: "#fff", textColor: "#000" },
    };
    const html = renderLandingPage(page);
    expect(html).toContain("Click");
    expect(html).toContain("https://example.com");
    expect(html).toContain("background:#000");
  });

  test("renders text block", () => {
    const page: LandingPage = {
      title: "P",
      blocks: [{ type: "text", content: "Hello world", align: "center" }],
      theme: { fontFamily: "Arial", bgColor: "#fff", textColor: "#000" },
    };
    const html = renderLandingPage(page);
    expect(html).toContain("Hello world");
    expect(html).toContain("text-align:center");
  });

  test("renders image block", () => {
    const page: LandingPage = {
      title: "P",
      blocks: [{ type: "image", src: "https://example.com/img.png", alt: "pic", width: 200, height: 100 }],
      theme: { fontFamily: "Arial", bgColor: "#fff", textColor: "#000" },
    };
    const html = renderLandingPage(page);
    expect(html).toContain("img.png");
    expect(html).toContain('alt="pic"');
  });

  test("renders social block", () => {
    const page: LandingPage = {
      title: "P",
      blocks: [{ type: "social", links: [{ platform: "Facebook", url: "https://fb.com" }] }],
      theme: { fontFamily: "Arial", bgColor: "#fff", textColor: "#000" },
    };
    const html = renderLandingPage(page);
    expect(html).toContain("Facebook");
    expect(html).toContain("https://fb.com");
  });

  test("renders divider block", () => {
    const page: LandingPage = {
      title: "P",
      blocks: [{ type: "divider", style: "dashed" }],
      theme: { fontFamily: "Arial", bgColor: "#fff", textColor: "#000" },
    };
    const html = renderLandingPage(page);
    expect(html).toContain("dashed");
  });

  test("escapes HTML in text blocks", () => {
    const page: LandingPage = {
      title: "Test",
      blocks: [{ type: "text", content: "<script>alert('xss')</script>", align: "left" }],
      theme: { fontFamily: "Arial", bgColor: "#fff", textColor: "#000" },
    };
    const html = renderLandingPage(page);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  test("không thực thi raw HTML block", () => {
    const page: LandingPage = {
      title: "Unsafe",
      blocks: [{ type: "html", html: "<img src=x onerror=alert(1)><script>alert(2)</script>" }],
      theme: { fontFamily: "Arial", bgColor: "#fff", textColor: "#000" },
    };

    const html = renderLandingPage(page);

    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;script&gt;");
  });

  test("loại URL và CSS token có thể thoát khỏi markup", () => {
    const page: LandingPage = {
      title: "Unsafe styles",
      blocks: [
        { type: "button", text: "Run", url: "javascript:alert(1)", style: "solid", color: "red;}</style><script>alert(2)</script>" },
        { type: "image", src: "javascript:alert(3)", alt: "x", width: 1, height: 1 },
      ],
      theme: {
        fontFamily: "Arial;}</style><script>alert(4)</script>",
        bgColor: "red;}</style><script>alert(5)</script>",
        textColor: "#000",
      },
    };

    const html = renderLandingPage(page);

    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<script>");
  });

  test("renders the common landing widgets and simulates embeds in preview", () => {
    const html = renderLandingPage({
      title: "Widgets",
      blocks: [
        { type: "links", title: "Khám phá", links: [{ label: "Home", url: "https://example.com" }] },
        { type: "video", provider: "youtube", url: "https://youtu.be/demo", title: "Video" },
        { type: "form", provider: "typeform", url: "https://form.typeform.com/to/demo", title: "Form" },
        { type: "map", provider: "google", url: "https://www.google.com/maps/embed?pb=demo", title: "Map" },
        { type: "spacer", size: "large" },
      ],
      theme: { fontFamily: "Arial", bgColor: "#fff", textColor: "#000" },
    }, { previewMode: true });
    expect(html).toContain("Khám phá");
    expect(html).toContain("Embed sẽ hoạt động trên trang công khai");
    expect(html).not.toContain("<iframe");
    expect(html).toContain("landing-spacer-large");
  });

  test("validates BIO and rejects arbitrary landing embeds", () => {
    validateHostedContent("bio", {
      title: "Linh",
      links: [{ label: "Portfolio", url: "https://example.com" }],
      socials: [],
    });
    expect(() => validateHostedContent("landing", {
      title: "Unsafe",
      blocks: [{ type: "video", provider: "youtube", url: "https://evil.example/embed/1", title: "Video" }],
    })).toThrow(ContentValidationError);
  });
});
