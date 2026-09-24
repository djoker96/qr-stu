import { test, expect, describe } from "bun:test";
import { expiredPage } from "../src/status-page.ts";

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
