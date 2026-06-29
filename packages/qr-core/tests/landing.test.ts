/**
 * TDD: Landing page rendering
 */
import { describe, expect, test } from "bun:test";
import { renderLandingPage } from "../src/landing.ts";
import type { LandingPage } from "../src/landing.ts";

describe("renderLandingPage", () => {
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
});
