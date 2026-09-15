import { describe, expect, test } from "bun:test";
import { assertSafeOutboundUrl, safeFetch } from "../src/outbound-http.ts";

describe("assertSafeOutboundUrl", () => {
  test("từ chối cloud metadata IP dù dùng HTTPS", async () => {
    await expect(
      assertSafeOutboundUrl("https://169.254.169.254/latest/meta-data/"),
    ).rejects.toThrow("public HTTPS");
  });

  test("từ chối IPv4 nội bộ được ánh xạ qua IPv6", async () => {
    for (const url of [
      "https://[::ffff:7f00:1]/admin",
      "https://[::ffff:a00:1]/admin",
    ]) {
      await expect(assertSafeOutboundUrl(url)).rejects.toThrow("public HTTPS");
    }
  });

  test("từ chối dải IP reserved/documentation", async () => {
    await expect(
      assertSafeOutboundUrl("https://192.0.2.1/hook"),
    ).rejects.toThrow("public HTTPS");
  });

  test("từ chối hostname phân giải tới loopback/private address", async () => {
    await expect(
      assertSafeOutboundUrl("https://webhook.example.com/hook", async () => [
        { address: "127.0.0.1", family: 4 },
      ]),
    ).rejects.toThrow("public HTTPS");
  });

  test("từ chối hostname nếu bất kỳ bản ghi DNS nào là IPv6 private", async () => {
    await expect(
      assertSafeOutboundUrl("https://rebinding.example.com/hook", async () => [
        { address: "2606:2800:220:1:248:1893:25c8:1946", family: 6 },
        { address: "fd00::1", family: 6 },
      ]),
    ).rejects.toThrow("public HTTPS");
  });
});

describe("safeFetch", () => {
  test("không đi theo redirect từ endpoint đã kiểm tra", async () => {
    await expect(safeFetch(
      "https://public.example.com/hook",
      {},
      {
        resolveHost: async () => [{ address: "93.184.216.34", family: 4 }],
        fetch: async () => new Response(null, {
          status: 302,
          headers: { location: "https://127.0.0.1/admin" },
        }),
      },
    )).rejects.toThrow("redirect");
  });
});
