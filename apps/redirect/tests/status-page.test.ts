import { test, expect, describe } from "bun:test";
import { expiredPage } from "../src/status-page.ts";

describe("brand status page (Task 8)", () => {
  test("expired -> 410 HTML, copy hết hạn, có brand", async () => {
    const res = expiredPage("expired");
    expect(res.status).toBe(410);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain("hết hạn");
    expect(html).toContain("xQRcode");
  });

  test("paused -> copy tạm dừng", async () => {
    const html = await expiredPage("paused").text();
    expect(html).toContain("tạm dừng");
  });

  test("default = expired", async () => {
    const html = await expiredPage().text();
    expect(html).toContain("hết hạn");
  });
});
