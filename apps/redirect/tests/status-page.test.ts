import { test, expect, describe } from "bun:test";
import { expiredPage, passwordRedirectPage } from "../src/status-page.ts";

test("password navigation allows only web URLs and escapes query parameters", async () => {
  expect(passwordRedirectPage("javascript:alert(1)").status).toBe(400);
  expect(passwordRedirectPage("invalid").status).toBe(400);
  const res = passwordRedirectPage("https://example.com/a?x=1&y=2#section");
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(res.headers.get("referrer-policy")).toBe("no-referrer");
  const html = await res.text();
  expect(html).toContain('content="0;url=https://example.com/a?x=1&amp;y=2#section"');
  expect(html).toContain('href="https://example.com/a?x=1&amp;y=2#section"');
});

describe("brand status page (Task 8)", () => {
  test("expired -> 410 HTML, copy hết hạn, có brand", async () => {
    const res = expiredPage("expired");
    expect(res.status).toBe(410);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain("hết hạn");
    expect(html).toContain("QR-stu.com");
  });

  test("paused -> copy tạm dừng", async () => {
    const html = await expiredPage("paused").text();
    expect(html).toContain("tạm dừng");
  });

  test("default = expired", async () => {
    const html = await expiredPage().text();
    expect(html).toContain("hết hạn");
  });

  test("escape branding và chặn URL/CSS có thể thực thi script", async () => {
    const res = expiredPage("expired", {
      brandName: "<script>alert(1)</script>",
      brandLogo: "javascript:alert(2)",
      brandColor: "red}</style><script>alert(3)</script>",
    });
    const html = await res.text();

    expect(html).not.toContain("<script>");
    expect(html).not.toContain("javascript:");
    expect(html).toContain("&lt;script&gt;");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
  });
});
